from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.common import error_responses
from app.schemas.report import RevenueReport
from app.services.report import ReportService

router = APIRouter(tags=["reports"])

EXCEL_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def get_service(db: Annotated[Session, Depends(get_db)]) -> ReportService:
    return ReportService(db)


ServiceDep = Annotated[ReportService, Depends(get_service)]


@router.get(
    "/reports/revenue-by-month",
    response_model=RevenueReport,
    summary="Отчёт: выручка по месяцам",
    responses={
        200: {"content": {"text/csv": {}, EXCEL_TYPE: {}}},
        **error_responses(400),
    },
)
def revenue_by_month(
    service: ServiceDep,
    date_from: Annotated[date | None, Query(description="Оплаты не раньше этой даты")] = None,
    date_to: Annotated[date | None, Query(description="Оплаты не позже этой даты")] = None,
    format: Annotated[
        Literal["json", "csv", "excel"], Query(description="Формат: json, csv или excel")
    ] = "json",
):
    """Сумма и количество оплат по месяцам за выбранный период.

    - **json**: данные для экрана
    - **csv**: файл с разделителем «;», открывается в Excel
    - **excel**: файл .xlsx с заголовками, форматом денег и строкой итогов"""
    report = service.revenue_by_month(date_from, date_to)
    if format == "csv":
        return StreamingResponse(
            service.revenue_csv(report),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": "attachment; filename=revenue-by-month.csv"},
        )
    if format == "excel":
        return StreamingResponse(
            service.revenue_excel(report),
            media_type=EXCEL_TYPE,
            headers={"Content-Disposition": "attachment; filename=revenue-by-month.xlsx"},
        )
    return report


@router.get(
    "/bookings/{booking_id}/invoice",
    summary="Печатная форма: счёт по брони (PDF)",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}, **error_responses(404)},
)
def booking_invoice(booking_id: int, service: ServiceDep):
    """Счёт за проживание: гость, период, номера с ценой за ночь, итог, оплаты и остаток."""
    pdf = service.booking_invoice(booking_id)
    return Response(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"inline; filename=invoice-{booking_id}.pdf"},
    )
