from datetime import date

from sqlalchemy.orm import Session

from app.core.errors import BadRequestError, ConflictError, NotFoundError, check_range
from app.models import Booking, BookingRoom, BookingStatus, RoomStatus
from app.repositories.booking import BookingRepository
from app.repositories.user import UserRepository
from app.schemas.booking import BookingCreate
from app.schemas.common import Pagination, Sorting, make_page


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
        if self.users.get(data.guest_id) is None:
            raise BadRequestError(f"User {data.guest_id} does not exist", field="guest_id")

        rooms = self.repo.get_rooms(data.room_ids)
        missing = set(data.room_ids) - {room.id for room in rooms}
        if missing:
            raise BadRequestError(
                f"Rooms do not exist: {', '.join(map(str, sorted(missing)))}", field="room_ids"
            )
        for room in rooms:
            if room.status == RoomStatus.maintenance:
                raise BadRequestError(f"Room {room.number} is under maintenance", field="room_ids")

        busy = self.repo.busy_room_ids(data.room_ids, data.check_in, data.check_out)
        if busy:
            raise ConflictError(
                f"Rooms are already booked for these dates: {', '.join(map(str, sorted(busy)))}",
                field="room_ids",
            )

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

        # Бронь и её номера пишутся в одной транзакции: если вставка строки
        # booking_rooms упадёт (например, на exclusion constraint при
        # одновременной брони того же номера), не останется брони без номеров.
        try:
            self.repo.add(booking)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        self.db.refresh(booking)
        return booking
