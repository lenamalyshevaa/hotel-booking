import csv
from datetime import date, datetime
from decimal import Decimal
from io import BytesIO, StringIO
from pathlib import Path

import xlsxwriter
from jinja2 import Environment, FileSystemLoader
from sqlalchemy.orm import Session
from weasyprint import HTML

from app.core.errors import NotFoundError, check_range
from app.models import BookingStatus, PaymentMethod
from app.repositories.report import ReportRepository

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
        output = StringIO()
        writer = csv.writer(output, delimiter=";")

        def take() -> str:
            text = output.getvalue()
            output.seek(0)
            output.truncate(0)
            return text

        # BOM в начале файла, чтобы Excel открыл кириллицу в UTF-8 без кракозябр.
        yield "﻿"
        writer.writerow(["Месяц", "Количество оплат", "Сумма"])
        yield take()
        for month in report["months"]:
            writer.writerow([month["month"], month["payments"], str(month["amount"])])
            yield take()
        payments = sum(m["payments"] for m in report["months"])
        writer.writerow(["Итого", payments, str(report["total_amount"])])
        yield take()

    def revenue_excel(self, report: dict) -> BytesIO:
        output = BytesIO()
        workbook = xlsxwriter.Workbook(output, {"in_memory": True})
        sheet = workbook.add_worksheet("Выручка")

        title = workbook.add_format({"bold": True, "font_size": 14})
        header = workbook.add_format({"bold": True, "bg_color": "#D9E1F2", "border": 1})
        cell = workbook.add_format({"border": 1})
        amount = workbook.add_format({"border": 1, "num_format": "#,##0.00"})
        total_label = workbook.add_format({"bold": True, "border": 1})
        total_amount = workbook.add_format({"bold": True, "border": 1, "num_format": "#,##0.00"})

        period_from = report["date_from"].strftime("%d.%m.%Y") if report["date_from"] else "начала"
        period_to = report["date_to"].strftime("%d.%m.%Y") if report["date_to"] else "сегодня"
        sheet.write(0, 0, f"Выручка по месяцам с {period_from} по {period_to}", title)

        sheet.write_row(2, 0, ["Месяц", "Количество оплат", "Сумма, руб."], header)
        row = 3
        for month in report["months"]:
            sheet.write(row, 0, month["month"], cell)
            sheet.write_number(row, 1, month["payments"], cell)
            sheet.write_number(row, 2, float(month["amount"]), amount)
            row += 1

        sheet.write(row, 0, "Итого", total_label)
        if report["months"]:
            sheet.write_formula(row, 1, f"=SUM(B4:B{row})", total_label)
            sheet.write_formula(row, 2, f"=SUM(C4:C{row})", total_amount)
        else:
            sheet.write_number(row, 1, 0, total_label)
            sheet.write_number(row, 2, 0, total_amount)

        sheet.set_column(0, 0, 14)
        sheet.set_column(1, 1, 20)
        sheet.set_column(2, 2, 18)
        workbook.close()
        output.seek(0)
        return output

    def booking_invoice(self, booking_id: int) -> bytes:
        booking = self.repo.booking_for_invoice(booking_id)
        if booking is None:
            raise NotFoundError(f"Booking {booking_id} not found")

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
