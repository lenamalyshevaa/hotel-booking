from datetime import date, datetime, timedelta
from decimal import Decimal
from io import BytesIO
from pathlib import Path

from jinja2 import Environment, FileSystemLoader
from sqlalchemy.orm import Session
from weasyprint import HTML

from app.core.errors import NotFoundError, check_range
from app.models import BookingStatus, PaymentMethod, User
from app.repositories.report import ReportRepository
from app.services.booking import check_booking_access
from app.services.export import Column, to_csv, to_excel

TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "templates"

STATUS_NAMES = {
    BookingStatus.pending: "Ожидает подтверждения",
    BookingStatus.confirmed: "Подтверждена",
    BookingStatus.checked_in: "Гость заселён",
    BookingStatus.checked_out: "Гость выехал",
    BookingStatus.cancelled: "Отменена",
}

METHOD_NAMES = {
    PaymentMethod.cash: "Наличные",
    PaymentMethod.card: "Карта",
    PaymentMethod.transfer: "Перевод",
}


def money(value: Decimal) -> str:
    return f"{value:,.2f}".replace(",", " ") + " руб."


REVENUE_COLUMNS = [
    Column("Месяц"),
    Column("Количество оплат", "int", total=True),
    Column("Сумма, руб.", "money", total=True),
]

ROOM_TYPE_COLUMNS = [
    Column("Категория"),
    Column("Броней", "int", total=True),
    Column("Ночей", "int", total=True),
    Column("Выручка, руб.", "money", total=True),
    Column("Средняя цена за ночь, руб.", "money"),
]

# Сколько дней назад начинается период дашборда (включая сегодня)
PERIOD_DAYS = {"week": 7, "month": 30, "year": 365}


def period_start(period: str) -> datetime:
    start = date.today() - timedelta(days=PERIOD_DAYS[period] - 1)
    return datetime(start.year, start.month, start.day)


def period_text(date_from: date | None, date_to: date | None) -> str:
    period_from = date_from.strftime("%d.%m.%Y") if date_from else "начала"
    period_to = date_to.strftime("%d.%m.%Y") if date_to else "сегодня"
    return f"с {period_from} по {period_to}"


templates = Environment(loader=FileSystemLoader(TEMPLATES_DIR), autoescape=True)
templates.filters["money"] = money


class ReportService:
    def __init__(self, db: Session) -> None:
        self.repo = ReportRepository(db)

    def revenue_by_month(self, date_from: date | None, date_to: date | None) -> dict:
        check_range(date_from, date_to, "date_from", "date_to")
        months = [row._asdict() for row in self.repo.revenue_by_month(date_from, date_to)]
        return {
            "date_from": date_from,
            "date_to": date_to,
            "total_amount": sum((m["amount"] for m in months), start=Decimal(0)),
            "months": months,
        }

    def revenue_csv(self, report: dict):
        rows = [[m["month"], m["payments"], m["amount"]] for m in report["months"]]
        payments = sum(m["payments"] for m in report["months"])
        return to_csv(REVENUE_COLUMNS, rows, ["Итого", payments, report["total_amount"]])

    def revenue_excel(self, report: dict) -> BytesIO:
        rows = [[m["month"], m["payments"], m["amount"]] for m in report["months"]]
        title = f"Выручка по месяцам {period_text(report['date_from'], report['date_to'])}"
        return to_excel(title, "Выручка", REVENUE_COLUMNS, rows)

    # Аналитический отчёт: выручка по категориям номеров

    def revenue_by_room_type(self, date_from: date | None, date_to: date | None) -> dict:
        check_range(date_from, date_to, "date_from", "date_to")
        items = [row._asdict() for row in self.repo.revenue_by_room_type(date_from, date_to)]
        return {
            "date_from": date_from,
            "date_to": date_to,
            "total_revenue": sum((i["revenue"] for i in items), start=Decimal(0)),
            "items": items,
        }

    def room_type_rows(self, report: dict) -> list[list]:
        return [
            [i["room_type"], i["bookings"], i["nights"], i["revenue"], i["avg_price_per_night"]]
            for i in report["items"]
        ]

    def room_type_csv(self, report: dict):
        items = report["items"]
        total_row = [
            "Итого",
            sum(i["bookings"] for i in items),
            sum(i["nights"] for i in items),
            report["total_revenue"],
            "",
        ]
        return to_csv(ROOM_TYPE_COLUMNS, self.room_type_rows(report), total_row)

    def room_type_excel(self, report: dict) -> BytesIO:
        title = (
            "Выручка по категориям номеров "
            f"{period_text(report['date_from'], report['date_to'])}"
        )
        return to_excel(title, "По категориям", ROOM_TYPE_COLUMNS, self.room_type_rows(report))

    # Дашборд

    def dashboard_kpi(self, period: str) -> dict:
        since = period_start(period)
        revenue = self.repo.revenue_since(since)
        bookings = self.repo.bookings_since(since)
        return {
            "period": period,
            "date_from": since.date(),
            "revenue": revenue.amount,
            "payments": revenue.payments,
            "bookings": bookings.count,
            "avg_booking_price": bookings.avg_price or Decimal(0),
            "new_guests": self.repo.new_guests_since(since),
        }

    def revenue_chart(self, period: str) -> list[dict]:
        """Точки для графика выручки: по дням за неделю и месяц, по месяцам
        за год. Дни и месяцы без оплат добавляем с нулём, иначе на графике
        линия соединит соседние точки и провала не будет видно."""
        since = period_start(period)
        if period == "year":
            rows = self.repo.revenue_by_month_since(since)
            dates = []
            current = since.date().replace(day=1)
            while current <= date.today():
                dates.append(current)
                # Первое число следующего месяца
                current = (current + timedelta(days=32)).replace(day=1)
        else:
            rows = self.repo.revenue_by_day(since)
            days = (date.today() - since.date()).days + 1
            dates = [since.date() + timedelta(days=i) for i in range(days)]

        amounts = {row.date: row.amount for row in rows}
        return [{"date": d, "amount": amounts.get(d, Decimal(0))} for d in dates]

    def top_room_types(self, limit: int) -> list[dict]:
        rows = self.repo.revenue_by_room_type(None, None, limit=limit)
        return [row._asdict() for row in rows]

    def booking_invoice(self, booking_id: int, user: User) -> bytes:
        booking = self.repo.booking_for_invoice(booking_id)
        if booking is None:
            raise NotFoundError(f"Booking {booking_id} not found")
        check_booking_access(booking, user)

        paid = sum((p.amount for p in booking.payments), start=Decimal(0))
        html = templates.get_template("invoice.html").render(
            booking=booking,
            status=STATUS_NAMES[booking.status],
            payments=[(p, METHOD_NAMES[p.method]) for p in booking.payments],
            paid=paid,
            to_pay=max(booking.total_price - paid, Decimal(0)),
            created=datetime.now().strftime("%d.%m.%Y"),
        )
        return HTML(string=html).write_pdf()
