from datetime import date
from decimal import Decimal

from sqlalchemy import func, select

from app.models import ACTIVE_BOOKING_STATUSES, Booking, BookingRoom, BookingStatus, Payment, Room
from app.repositories.base import BaseRepository


class BookingRepository(BaseRepository[Booking]):
    model = Booking
    sort_fields = frozenset({"id", "check_in", "total_price", "created_at"})

    def get_rooms(self, room_ids: list[int]) -> list[Room]:
        return list(self.db.scalars(select(Room).where(Room.id.in_(room_ids))))

    def lock_rooms(self, room_ids: list[int]) -> list[Room]:
        """Номера с пессимистичной блокировкой: SELECT ... FOR UPDATE OF rooms.

        Второй запрос, который бронирует те же номера, ждёт здесь, пока первый
        не сделает commit или rollback, и только потом проверяет занятость.
        of=Room: блокируем только строки rooms, без room_types (категория
        подгружается JOIN-ом, а её блокировать не нужно).
        order_by(Room.id): номера блокируются всегда в одном порядке,
        иначе две брони [1, 2] и [2, 1] могут заблокировать друг друга (deadlock).
        """
        stmt = (
            select(Room)
            .where(Room.id.in_(room_ids))
            .order_by(Room.id)
            .with_for_update(of=Room)
        )
        return list(self.db.scalars(stmt))

    def get_for_update(self, booking_id: int) -> Booking | None:
        """Бронь с блокировкой строки до конца транзакции.

        Пока одна операция меняет статус брони или добавляет оплату,
        другая операция с этой же бронью ждёт и потом видит уже новые данные.
        """
        stmt = select(Booking).where(Booking.id == booking_id).with_for_update()
        return self.db.scalars(stmt).first()

    def paid_amount(self, booking_id: int) -> Decimal:
        stmt = select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.booking_id == booking_id
        )
        return Decimal(self.db.scalar(stmt))

    def get_payments(self, booking_id: int) -> list[Payment]:
        stmt = select(Payment).where(Payment.booking_id == booking_id).order_by(Payment.id)
        return list(self.db.scalars(stmt))

    def busy_room_ids(self, room_ids: list[int], check_in: date, check_out: date) -> list[int]:
        stmt = (
            select(BookingRoom.room_id)
            .join(Booking)
            .where(
                BookingRoom.room_id.in_(room_ids),
                Booking.status.in_(ACTIVE_BOOKING_STATUSES),
                Booking.check_in < check_out,
                Booking.check_out > check_in,
            )
            .distinct()
        )
        return list(self.db.scalars(stmt))

    def list_filtered(
        self,
        *,
        offset: int,
        limit: int,
        sort_by: str,
        sort_order: str,
        guest_id: int | None = None,
        status: BookingStatus | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> tuple[list[Booking], int]:
        filters = []
        if guest_id is not None:
            filters.append(Booking.guest_id == guest_id)
        if status is not None:
            filters.append(Booking.status == status)
        if date_from is not None:
            filters.append(Booking.check_out > date_from)
        if date_to is not None:
            filters.append(Booking.check_in <= date_to)
        return self.get_many(
            offset=offset, limit=limit, sort_by=sort_by, sort_order=sort_order, filters=filters
        )
