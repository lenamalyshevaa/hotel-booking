from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models import Booking, BookingRoom, BookingStatus, Payment, Room, RoomType, User, UserRole


class ReportRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def revenue_by_month(self, date_from: date | None, date_to: date | None):
        month = func.to_char(func.date_trunc("month", Payment.paid_at), "YYYY-MM")
        stmt = select(
            month.label("month"),
            func.count(Payment.id).label("payments"),
            func.sum(Payment.amount).label("amount"),
        )
        if date_from is not None:
            stmt = stmt.where(Payment.paid_at >= date_from)
        if date_to is not None:
            stmt = stmt.where(Payment.paid_at < date_to + timedelta(days=1))
        return self.db.execute(stmt.group_by(month).order_by(month)).all()

    def booking_for_invoice(self, booking_id: int) -> Booking | None:
        # Для счёта нужны гость и оплаты, грузим их сразу вместе с бронью.
        stmt = (
            select(Booking)
            .where(Booking.id == booking_id)
            .options(selectinload(Booking.guest), selectinload(Booking.payments))
        )
        return self.db.scalar(stmt)

    # Дашборд

    def revenue_since(self, since: datetime):
        # Сумма и количество оплат с даты since
        return self.db.execute(
            select(
                func.coalesce(func.sum(Payment.amount), 0).label("amount"),
                func.count(Payment.id).label("payments"),
            ).where(Payment.paid_at >= since)
        ).one()

    def bookings_since(self, since: datetime):
        # Новые брони с даты since, отменённые не считаем
        return self.db.execute(
            select(
                func.count(Booking.id).label("count"),
                func.round(func.avg(Booking.total_price), 2).label("avg_price"),
            ).where(Booking.created_at >= since, Booking.status != BookingStatus.cancelled)
        ).one()

    def new_guests_since(self, since: datetime) -> int:
        return self.db.scalar(
            select(func.count(User.id)).where(
                User.role == UserRole.guest, User.created_at >= since
            )
        )

    def revenue_by_day(self, since: datetime):
        day = func.date(Payment.paid_at)
        return self.db.execute(
            select(day.label("date"), func.sum(Payment.amount).label("amount"))
            .where(Payment.paid_at >= since)
            .group_by(day)
            .order_by(day)
        ).all()

    def revenue_by_month_since(self, since: datetime):
        # Для графика за год: первый день месяца как дата точки
        month = func.date(func.date_trunc("month", Payment.paid_at))
        return self.db.execute(
            select(month.label("date"), func.sum(Payment.amount).label("amount"))
            .where(Payment.paid_at >= since)
            .group_by(month)
            .order_by(month)
        ).all()

    def revenue_by_room_type(
        self, date_from: date | None, date_to: date | None, limit: int | None = None
    ):
        """Выручка по категориям номеров: сколько броней, ночей и денег
        принесла каждая категория. Отменённые брони не считаем.

        Стоимость строки брони: цена за ночь на момент брони × число ночей.
        Брони попадают в период по дате заезда."""
        nights = BookingRoom.check_out - BookingRoom.check_in
        revenue = func.sum(BookingRoom.price_per_night * nights)
        stmt = (
            select(
                RoomType.id.label("room_type_id"),
                RoomType.name.label("room_type"),
                func.count(func.distinct(BookingRoom.booking_id)).label("bookings"),
                func.sum(nights).label("nights"),
                revenue.label("revenue"),
                func.round(revenue / func.sum(nights), 2).label("avg_price_per_night"),
            )
            .join(Room, Room.id == BookingRoom.room_id)
            .join(RoomType, RoomType.id == Room.room_type_id)
            .join(Booking, Booking.id == BookingRoom.booking_id)
            .where(Booking.status != BookingStatus.cancelled)
            .group_by(RoomType.id)
            .order_by(revenue.desc(), RoomType.name)
        )
        if date_from is not None:
            stmt = stmt.where(Booking.check_in >= date_from)
        if date_to is not None:
            stmt = stmt.where(Booking.check_in <= date_to)
        if limit is not None:
            stmt = stmt.limit(limit)
        return self.db.execute(stmt).all()
