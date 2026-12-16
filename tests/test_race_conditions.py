"""Параллельные запросы к одной брони или номеру.

Каждый поток работает со своей сессией (как два разных HTTP-запроса).
Barrier запускает потоки одновременно.
"""

import threading
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

from app.core.errors import (
    InvalidStatusTransitionError,
    PaymentExceedsRemainingError,
    RoomsAlreadyBookedError,
)
from app.database import SessionLocal
from app.models import PaymentMethod
from app.repositories.booking import BookingRepository
from app.schemas.booking import BookingCreate, PaymentCreate
from app.services.booking import BookingService
from tests.conftest import TODAY, TOMORROW


def run_in_parallel(func, count=2):
    """Запускает func(service) в count потоках одновременно.
    Возвращает список: результат или пойманное исключение для каждого потока."""
    barrier = threading.Barrier(count)

    def worker():
        session = SessionLocal()
        try:
            barrier.wait()
            return func(BookingService(session))
        except Exception as e:
            return e
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=count) as pool:
        futures = [pool.submit(worker) for _ in range(count)]
        return [f.result() for f in futures]


def test_parallel_bookings_of_same_room(service, guest, rooms, admin):
    """Два гостя одновременно бронируют последний свободный номер: успешна только одна бронь."""
    data = BookingCreate(guest_id=guest.id, room_ids=[rooms[0].id], check_in=TODAY, check_out=TOMORROW)

    results = run_in_parallel(lambda s: s.create(data, admin), count=5)

    errors = [r for r in results if isinstance(r, Exception)]
    assert len(results) - len(errors) == 1
    assert len(errors) == 4
    assert all(isinstance(e, RoomsAlreadyBookedError) for e in errors)


def test_parallel_payments_do_not_overpay(service, make_booking, notifications, admin):
    """Два кассира одновременно вносят полную стоимость: проходит только одна оплата."""
    booking = make_booking()  # 4000 руб.
    full = PaymentCreate(amount=Decimal("4000"), method=PaymentMethod.card)

    results = run_in_parallel(lambda s: s.add_payment(booking.id, full))

    errors = [r for r in results if isinstance(r, Exception)]
    assert len(errors) == 1
    assert isinstance(errors[0], PaymentExceedsRemainingError)
    assert sum(p.amount for p in service.get_payments(booking.id, admin)) == Decimal("4000.00")


def test_parallel_confirm(service, make_booking, notifications):
    """Два администратора одновременно подтверждают бронь: второй получает ошибку перехода."""
    booking = make_booking()

    results = run_in_parallel(lambda s: s.confirm(booking.id))

    errors = [r for r in results if isinstance(r, Exception)]
    assert len(errors) == 1
    assert isinstance(errors[0], InvalidStatusTransitionError)
    assert len(notifications) == 1


def test_second_transaction_waits_for_lock(service, make_booking, notifications, admin):
    """Показываем саму блокировку: пока первая транзакция держит FOR UPDATE,
    оплата из второй ждёт и выполняется только после commit первой."""
    booking = make_booking()
    payment = PaymentCreate(amount=Decimal("100"), method=PaymentMethod.cash)
    second = threading.Thread(target=lambda: _pay_in_new_session(booking.id, payment))

    first = SessionLocal()
    try:
        BookingRepository(first).get_for_update(booking.id)  # блокировка, commit пока нет
        second.start()
        second.join(timeout=1)
        still_waiting = second.is_alive()
    finally:
        # Закрываем первую транзакцию в любом случае, иначе при упавшей проверке
        # она осталась бы открытой и мешала очистке таблиц после теста
        first.commit()
        first.close()
    second.join(timeout=5)

    assert still_waiting, "оплата должна ждать снятия блокировки"
    assert len(service.get_payments(booking.id, admin)) == 1


def _pay_in_new_session(booking_id, payment):
    session = SessionLocal()
    try:
        BookingService(session).add_payment(booking_id, payment)
    finally:
        session.close()
