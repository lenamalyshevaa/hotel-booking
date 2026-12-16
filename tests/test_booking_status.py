from decimal import Decimal

import pytest

from app.core.errors import (
    BookingNotPaidError,
    CheckInTooEarlyError,
    InvalidStatusTransitionError,
    NotFoundError,
)
from app.models import BookingStatus, PaymentMethod
from app.schemas.booking import PaymentCreate
from tests.conftest import TOMORROW


def pay(service, booking, amount):
    return service.add_payment(booking.id, PaymentCreate(amount=Decimal(amount), method=PaymentMethod.card))


def test_full_booking_lifecycle(service, make_booking, notifications, admin):
    """Бронь -> предоплата (подтверждение) -> заселение -> доплата -> выселение."""
    booking = make_booking()  # 4000 руб.

    pay(service, booking, "1000")
    assert service.get(booking.id, admin).status == BookingStatus.confirmed

    assert service.check_in(booking.id).status == BookingStatus.checked_in
    pay(service, booking, "3000")
    assert service.check_out(booking.id).status == BookingStatus.checked_out

    assert notifications == [
        (booking.id, BookingStatus.pending, BookingStatus.confirmed),
        (booking.id, BookingStatus.confirmed, BookingStatus.checked_in),
        (booking.id, BookingStatus.checked_in, BookingStatus.checked_out),
    ]


def test_confirm_without_payment(service, make_booking, notifications):
    booking = make_booking()

    assert service.confirm(booking.id).status == BookingStatus.confirmed
    assert notifications == [(booking.id, BookingStatus.pending, BookingStatus.confirmed)]


def test_cancel_confirmed_booking(service, make_booking, notifications, admin):
    booking = make_booking()
    service.confirm(booking.id)

    assert service.cancel(booking.id, admin).status == BookingStatus.cancelled


def run_action(service, action, booking_id, user):
    # Отмене нужен пользователь (гость может отменить только свою бронь),
    # остальные действия выполняет только администратор, это проверяет роутер
    if action == "cancel":
        return service.cancel(booking_id, user)
    return getattr(service, action)(booking_id)


# Недопустимые переходы: (действия, чтобы привести бронь в нужный статус, запрещённое действие)
@pytest.mark.parametrize(
    ("prepare", "action"),
    [
        ([], "check_in"),  # pending -> checked_in: сначала нужно подтвердить
        ([], "check_out"),  # pending -> checked_out
        (["confirm"], "confirm"),  # повторное подтверждение
        (["confirm"], "check_out"),  # выселение без заселения
        (["confirm", "check_in"], "cancel"),  # после заселения отменить нельзя
        (["cancel"], "confirm"),  # cancelled конечный статус
        (["cancel"], "cancel"),
    ],
)
def test_invalid_transitions(service, make_booking, notifications, prepare, action, admin):
    booking = make_booking()
    for step in prepare:
        run_action(service, step, booking.id, admin)
    status_before = service.get(booking.id, admin).status
    sent_before = len(notifications)

    with pytest.raises(InvalidStatusTransitionError) as error:
        run_action(service, action, booking.id, admin)

    assert error.value.status_code == 409
    assert error.value.context["current_status"] == status_before
    # Статус не изменился, уведомление не отправлено
    assert service.get(booking.id, admin).status == status_before
    assert len(notifications) == sent_before


def test_check_in_before_arrival_date(service, make_booking, notifications, admin):
    booking = make_booking(check_in=TOMORROW)
    service.confirm(booking.id)

    with pytest.raises(CheckInTooEarlyError):
        service.check_in(booking.id)

    assert service.get(booking.id, admin).status == BookingStatus.confirmed


def test_check_out_requires_full_payment(service, make_booking, notifications, admin):
    booking = make_booking()  # 4000 руб.
    pay(service, booking, "1500")
    service.check_in(booking.id)
    sent_before = len(notifications)

    with pytest.raises(BookingNotPaidError) as error:
        service.check_out(booking.id)

    assert error.value.context == {"remaining": "2500.00"}
    assert service.get(booking.id, admin).status == BookingStatus.checked_in
    assert len(notifications) == sent_before


def test_status_change_of_missing_booking(service):
    with pytest.raises(NotFoundError):
        service.confirm(999)
