from datetime import date
from decimal import Decimal

from sqlalchemy import Integer, cast, exists, func, select
from sqlalchemy.orm import contains_eager

from app.models import BookingRoom, Room, RoomStatus, RoomType
from app.repositories.base import BaseRepository, search_condition


class RoomRepository(BaseRepository[Room]):
    model = Room
    sort_fields = frozenset({"id", "number", "floor", "status"})

    def sort_columns(self, sort_by: str) -> list:
        if sort_by == "number":
            numeric_part = cast(func.substring(Room.number, "^[0-9]+"), Integer)
            return [numeric_part, Room.number]
        return super().sort_columns(sort_by)

    def get_by_number(self, number: str) -> Room | None:
        return self.db.scalar(select(Room).where(Room.number == number))

    def available(
        self,
        check_in: date,
        check_out: date,
        capacity: int | None = None,
        room_type_id: int | None = None,
    ) -> list[Room]:
        """Номера, свободные с check_in по check_out.

        Номер занят, если у него есть активная бронь (pending, confirmed,
        checked_in), которая пересекается с нужными датами. Даты и признак
        активности берём из booking_rooms: их поддерживает триггер, поэтому
        JOIN с bookings не нужен. Дата выезда одной брони может совпадать
        с датой заезда другой: check_in < check_out, а не <=.
        """
        busy = exists().where(
            BookingRoom.room_id == Room.id,
            BookingRoom.is_active,
            BookingRoom.check_in < check_out,
            BookingRoom.check_out > check_in,
        )
        stmt = (
            select(Room)
            .join(Room.room_type)
            # Категорию берём из этого же JOIN. Без contains_eager SQLAlchemy
            # добавил бы второй JOIN с room_types из-за lazy="joined" в модели.
            .options(contains_eager(Room.room_type))
            .where(Room.status != RoomStatus.maintenance, ~busy)
        )
        if capacity is not None:
            stmt = stmt.where(RoomType.capacity >= capacity)
        if room_type_id is not None:
            stmt = stmt.where(Room.room_type_id == room_type_id)
        # Сначала дешёвые, внутри одной цены по номеру
        stmt = stmt.order_by(RoomType.price_per_night, *self.sort_columns("number"))
        return list(self.db.scalars(stmt))

    def has_bookings(self, room_id: int) -> bool:
        return bool(self.db.scalar(select(exists().where(BookingRoom.room_id == room_id))))

    def list_filtered(
        self,
        *,
        offset: int,
        limit: int,
        sort_by: str,
        sort_order: str,
        room_type_id: int | None = None,
        status: RoomStatus | None = None,
        floor: int | None = None,
        min_capacity: int | None = None,
        max_price: Decimal | None = None,
        search: str | None = None,
    ) -> tuple[list[Room], int]:
        filters = []
        if room_type_id is not None:
            filters.append(Room.room_type_id == room_type_id)
        if status is not None:
            filters.append(Room.status == status)
        if floor is not None:
            filters.append(Room.floor == floor)
        if min_capacity is not None:
            filters.append(Room.room_type.has(RoomType.capacity >= min_capacity))
        if max_price is not None:
            filters.append(Room.room_type.has(RoomType.price_per_night <= max_price))
        if search:
            filters.append(
                search_condition(search, Room.number)
                | Room.room_type.has(search_condition(search, RoomType.name))
            )
        return self.get_many(
            offset=offset, limit=limit, sort_by=sort_by, sort_order=sort_order, filters=filters
        )
