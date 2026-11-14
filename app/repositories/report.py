from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models import Booking, Payment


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
