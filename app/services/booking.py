from datetime import date

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import (
    BadRequestError,
    BookingNotPaidError,
    CancelTooLateError,
    CheckInTooEarlyError,
    ForbiddenError,
    InvalidStatusTransitionError,
    NotFoundError,
    PaymentExceedsRemainingError,
    PaymentNotAllowedError,
    RoomsAlreadyBookedError,
    check_range,
)
from app.models import Booking, BookingRoom, BookingStatus, Payment, RoomStatus, User, UserRole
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


def check_booking_access(booking: Booking, user: User) -> None:
    """Гость видит только свои брони, персонал любые.

    Без этой проверки гость мог бы подставить в адрес чужой id
    и получить чужую бронь (уязвимость IDOR)."""
    if user.role == UserRole.guest and booking.guest_id != user.id:
        raise ForbiddenError("You can access only your own bookings")


class BookingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = BookingRepository(db)
        self.users = UserRepository(db)

    def get_many(
        self,
        page: Pagination,
        sort: Sorting,
        user: User,
        *,
        guest_id: int | None = None,
        status: BookingStatus | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> dict:
        check_range(date_from, date_to, "date_from", "date_to")
        # Гость видит только свои брони, какой бы guest_id он ни передал.
        # Фильтр в самом запросе, а не проверка после: чужие строки даже не читаются
        if user.role == UserRole.guest:
            guest_id = user.id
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

    def get(self, booking_id: int, user: User) -> Booking:
        booking = self.repo.get(booking_id)
        if booking is None:
            raise NotFoundError(f"Booking {booking_id} not found")
        check_booking_access(booking, user)
        return booking

    def create(self, data: BookingCreate, user: User) -> Booking:
        # 0. Для кого бронь. Гость бронирует только на себя: guest_id берём
        # из токена, а не из запроса, иначе можно оформить бронь на другого.
        # Администратор оформляет бронь за гостя (по телефону) и указывает guest_id
        if user.role == UserRole.guest:
            if data.guest_id is not None and data.guest_id != user.id:
                raise ForbiddenError("Guests can create bookings only for themselves")
            guest_id = user.id
        else:
            if data.guest_id is None:
                raise BadRequestError("guest_id is required", field="guest_id")
            guest_id = data.guest_id

        # 1. Проверки, которые не зависят от других броней, делаем до блокировок
        if self.users.get(guest_id) is None:
            raise BadRequestError(f"User {guest_id} does not exist", field="guest_id")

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
                guest_id=guest_id,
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

    def cancel(self, booking_id: int, user: User) -> Booking:
        return self._change_status(booking_id, BookingStatus.cancelled, user)

    def _change_status(
        self, booking_id: int, new_status: BookingStatus, user: User | None = None
    ) -> Booking:
        try:
            # 1. Блокируем бронь: два администратора не смогут одновременно,
            # например, отменить и заселить одну и ту же бронь
            booking = self.repo.get_for_update(booking_id)
            if booking is None:
                raise NotFoundError(f"Booking {booking_id} not found")
            old_status = booking.status

            # 2. Права и бизнес-правила проверяем до изменений.
            # Гость отменяет только свою бронь и только до дня заезда (правило 5)
            if user is not None and user.role == UserRole.guest:
                check_booking_access(booking, user)
                if new_status == BookingStatus.cancelled and date.today() >= booking.check_in:
                    raise CancelTooLateError(booking_id, booking.check_in.isoformat())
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

    def get_payments(self, booking_id: int, user: User) -> list[Payment]:
        self.get(booking_id, user)
        return self.repo.get_payments(booking_id)
