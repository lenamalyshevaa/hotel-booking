from datetime import date

from sqlalchemy import select

from app.models import ACTIVE_BOOKING_STATUSES, Booking, BookingRoom, BookingStatus, Room
from app.repositories.base import BaseRepository


class BookingRepository(BaseRepository[Booking]):
    model = Booking
    sort_fields = frozenset({"id", "check_in", "total_price", "created_at"})

    def get_rooms(self, room_ids: list[int]) -> list[Room]:
        return list(self.db.scalars(select(Room).where(Room.id.in_(room_ids))))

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
