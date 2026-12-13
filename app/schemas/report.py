from datetime import date
from decimal import Decimal

from pydantic import BaseModel


class MonthRevenue(BaseModel):
    month: str
    payments: int
    amount: Decimal


class RevenueReport(BaseModel):
    date_from: date | None
    date_to: date | None
    total_amount: Decimal
    months: list[MonthRevenue]


class DashboardKPI(BaseModel):
    period: str
    date_from: date
    revenue: Decimal
    payments: int
    bookings: int
    avg_booking_price: Decimal
    new_guests: int


class ChartPoint(BaseModel):
    date: date
    amount: Decimal


class RoomTypeRevenue(BaseModel):
    room_type_id: int
    room_type: str
    bookings: int
    nights: int
    revenue: Decimal
    avg_price_per_night: Decimal


class RoomTypeRevenueReport(BaseModel):
    date_from: date | None
    date_to: date | None
    total_revenue: Decimal
    items: list[RoomTypeRevenue]
