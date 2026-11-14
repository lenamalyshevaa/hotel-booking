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
