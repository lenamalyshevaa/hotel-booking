from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import (
    BadRequestError,
    BookingNotPaidError,
    CheckInTooEarlyError,
    InvalidStatusTransitionError,
    NotFoundError,
    PaymentExceedsRemainingError,
    PaymentNotAllowedError,
    RoomsAlreadyBookedError,
    check_range,
)
from app.models import Booking, BookingRoom, BookingStatus, Payment, RoomStatus
from app.repositories.booking import BookingRepository
from app.repositories.user import UserRepository
from app.schemas.booking import BookingCreate, PaymentCreate
from app.schemas.common import Pagination, Sorting, make_page
from app.services.notifications import notify_payment_added, notify_status_changed

# Из каких статусов можно перейти в новый статус (правило 7 из ТЗ).
# checked_out и cancelled конечные: из них никуда перейти нельзя.
ALLOWED_TRANSITIONS = {
    BookingStatus.confirmed: {BookingStatus.pending},
    BookingStatus.checked_in: {BookingStatus.confirmed},
    BookingStatus.checked_out: {BookingStatus.checked_in},
    BookingStatus.cancelled: {BookingStatus.pending, BookingStatus.confirmed},
}

# По каким броням принимаются оплаты
PAYABLE_STATUSES = {BookingStatus.pending, BookingStatus.confirmed, BookingStatus.checked_in}


class BookingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = BookingRepository(db)
        self.users = UserRepository(db)

    def get_many(
        self,
        page: Pagination,
        sort: Sorting,
        *,
        guest_id: int | None = None,
        status: BookingStatus | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> dict:
        check_range(date_from, date_to, "date_from", "date_to")
        items, total = self.repo.list_filtered(
            offset=page.offset,
            limit=page.per_page,
            sort_by=sort.sort_by,
            sort_order=sort.sort_order,
            guest_id=guest_id,
            status=status,
            date_from=date_from,
            date_to=date_to,
        )
        return make_page(items, total, page)

    def get(self, booking_id: int) -> Booking:
        booking = self.repo.get(booking_id)
        if booking is None:
            raise NotFoundError(f"Booking {booking_id} not found")
        return booking

    def create(self, data: BookingCreate) -> Booking:
        # 1. Проверки, которые не зависят от других броней, делаем до блокировок
        if self.users.get(data.guest_id) is None:
            raise BadRequestError(f"User {data.guest_id} does not exist", field="guest_id")

        try:
            # 2. Блокируем номера. Если в это же время кто-то бронирует тот же номер,
            # его запрос подождёт здесь и потом увидит нашу бронь как занятость
            rooms = self.repo.lock_rooms(data.room_ids)
            missing = set(data.room_ids) - {room.id for room in rooms}
            if missing:
                raise BadRequestError(
                    f"Rooms do not exist: {', '.join(map(str, sorted(missing)))}",
                    field="room_ids",
                )
            for room in rooms:
                if room.status == RoomStatus.maintenance:
                    raise BadRequestError(
                        f"Room {room.number} is under maintenance", field="room_ids"
                    )

            # 3. Проверка занятости: выполняется уже под блокировкой
            busy = self.repo.busy_room_ids(data.room_ids, data.check_in, data.check_out)
            if busy:
                raise RoomsAlreadyBookedError(busy)

            # 4. Бронь и её номера пишутся в одной транзакции: не останется
            # брони без номеров, если вставка одной из строк упадёт
            nights = (data.check_out - data.check_in).days
            booking = Booking(
                guest_id=data.guest_id,
                check_in=data.check_in,
                check_out=data.check_out,
                status=BookingStatus.pending,
                total_price=sum(room.room_type.price_per_night for room in rooms) * nights,
            )
            for room in rooms:
                booking.items.append(
                    BookingRoom(room_id=room.id, price_per_night=room.room_type.price_per_night)
                )
            self.repo.add(booking)

            # 5. Фиксация, блокировки номеров снимаются
            self.db.commit()
        except IntegrityError as e:
            self.db.rollback()
            # Запасной вариант: exclusion constraint в БД тоже не даст создать
            # пересекающуюся бронь. Превращаем ошибку БД в понятную бизнес-ошибку
            if "no_overlapping_active_bookings" in str(e.orig):
                raise RoomsAlreadyBookedError(data.room_ids) from e
            raise
        except Exception:
            self.db.rollback()
            raise

        self.db.refresh(booking)
        return booking

    def confirm(self, booking_id: int) -> Booking:
        return self._change_status(booking_id, BookingStatus.confirmed)

    def check_in(self, booking_id: int) -> Booking:
        return self._change_status(booking_id, BookingStatus.checked_in)

    def check_out(self, booking_id: int) -> Booking:
        return self._change_status(booking_id, BookingStatus.checked_out)

    def cancel(self, booking_id: int) -> Booking:
        return self._change_status(booking_id, BookingStatus.cancelled)

    def _change_status(self, booking_id: int, new_status: BookingStatus) -> Booking:
        try:
            # 1. Блокируем бронь: два администратора не смогут одновременно,
            # например, отменить и заселить одну и ту же бронь
            booking = self.repo.get_for_update(booking_id)
            if booking is None:
                raise NotFoundError(f"Booking {booking_id} not found")
            old_status = booking.status

            # 2. Валидация бизнес-правил до изменений
            if old_status not in ALLOWED_TRANSITIONS[new_status]:
                raise InvalidStatusTransitionError(booking_id, old_status, new_status)
            if new_status == BookingStatus.checked_in and date.today() < booking.check_in:
                raise CheckInTooEarlyError(booking_id, booking.check_in.isoformat())
            if new_status == BookingStatus.checked_out:
                remaining = booking.total_price - self.repo.paid_amount(booking_id)
                if remaining > 0:
                    raise BookingNotPaidError(booking_id, str(remaining))

            # 3. Изменение. При отмене и выселении триггер в БД снимает признак
            # is_active у строк booking_rooms, и номер освобождается для новых броней
            booking.status = new_status

            # 4. Фиксация
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

        # 5. Побочный эффект только после успешного commit
        notify_status_changed(booking_id, old_status, new_status)
        self.db.refresh(booking)
        return booking

    def add_payment(self, booking_id: int, data: PaymentCreate) -> Payment:
        try:
            # 1. Блокируем бронь: две оплаты по одной брони проходят строго
            # по очереди, поэтому вместе они не превысят стоимость брони
            booking = self.repo.get_for_update(booking_id)
            if booking is None:
                raise NotFoundError(f"Booking {booking_id} not found")
            old_status = booking.status

            # 2. Валидация бизнес-правил
            if old_status not in PAYABLE_STATUSES:
                raise PaymentNotAllowedError(booking_id, old_status)
            remaining = booking.total_price - self.repo.paid_amount(booking_id)
            if data.amount > remaining:
                raise PaymentExceedsRemainingError(str(data.amount), str(remaining))

            # 3. Изменения в двух таблицах: новая оплата и, если бронь ещё
            # не подтверждена, смена её статуса (оплата подтверждает бронь, ТЗ п. 3.3)
            payment = Payment(booking_id=booking_id, amount=data.amount, method=data.method)
            self.db.add(payment)
            if old_status == BookingStatus.pending:
                booking.status = BookingStatus.confirmed

            # 4. Фиксация: сохранится и оплата, и статус, или ничего
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

        # 5. Побочные эффекты после commit
        notify_payment_added(booking_id, data.amount, remaining - data.amount)
        if old_status == BookingStatus.pending:
            notify_status_changed(booking_id, old_status, BookingStatus.confirmed)
        self.db.refresh(payment)
        return payment

    def get_payments(self, booking_id: int) -> list[Payment]:
        self.get(booking_id)
        return self.repo.get_payments(booking_id)
