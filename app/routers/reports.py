from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.dependencies import CurrentUser, ManagerOnly
from app.database import get_db
from app.schemas.common import error_responses
from app.schemas.report import (
    ChartPoint,
    DashboardKPI,
    RevenueReport,
    RoomTypeRevenue,
    RoomTypeRevenueReport,
)
from app.services.report import ReportService

router = APIRouter(tags=["reports"], responses=error_responses(401, 403))

CSV_TYPE = "text/csv; charset=utf-8"
EXCEL_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def get_service(db: Annotated[Session, Depends(get_db)]) -> ReportService:
    return ReportService(db)


ServiceDep = Annotated[ReportService, Depends(get_service)]
PeriodQuery = Annotated[
    Literal["week", "month", "year"],
    Query(description="Период: последние 7 дней, 30 дней или 365 дней"),
]


def file_response(content, media_type: str, filename: str) -> StreamingResponse:
    return StreamingResponse(
        content,
        media_type=media_type,
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get(
    "/reports/revenue-by-month",
    response_model=RevenueReport,
    summary="Отчёт: выручка по месяцам",
    responses={
        200: {"content": {"text/csv": {}, EXCEL_TYPE: {}}},
        **error_responses(400),
    },
    dependencies=[ManagerOnly],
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
        return file_response(service.revenue_csv(report), CSV_TYPE, "revenue-by-month.csv")
    if format == "excel":
        return file_response(service.revenue_excel(report), EXCEL_TYPE, "revenue-by-month.xlsx")
    return report


@router.get(
    "/reports/analytics/revenue-by-room-type",
    response_model=RoomTypeRevenueReport,
    summary="Отчёт: выручка по категориям номеров",
    responses={
        200: {"content": {"text/csv": {}, EXCEL_TYPE: {}}},
        **error_responses(400),
    },
    dependencies=[ManagerOnly],
)
def revenue_by_room_type(
    service: ServiceDep,
    date_from: Annotated[date | None, Query(description="Заезд не раньше этой даты")] = None,
    date_to: Annotated[date | None, Query(description="Заезд не позже этой даты")] = None,
    format: Annotated[
        Literal["json", "csv", "excel"], Query(description="Формат: json, csv или excel")
    ] = "json",
):
    """Сколько броней, ночей и выручки принесла каждая категория номеров
    (GROUP BY по категории). Отменённые брони не учитываются, брони попадают
    в период по дате заезда. Сортировка по выручке, сначала самые доходные."""
    report = service.revenue_by_room_type(date_from, date_to)
    if format == "csv":
        return file_response(service.room_type_csv(report), CSV_TYPE, "revenue-by-room-type.csv")
    if format == "excel":
        return file_response(
            service.room_type_excel(report), EXCEL_TYPE, "revenue-by-room-type.xlsx"
        )
    return report


@router.get(
    "/reports/dashboard/kpi",
    response_model=DashboardKPI,
    summary="Дашборд: ключевые показатели за период",
    dependencies=[ManagerOnly],
)
def dashboard_kpi(service: ServiceDep, period: PeriodQuery = "month"):
    """- **revenue**, **payments**: сумма и количество оплат за период
    - **bookings**, **avg_booking_price**: новые брони (без отменённых) и их средняя стоимость
    - **new_guests**: зарегистрированные за период гости"""
    return service.dashboard_kpi(period)


@router.get(
    "/reports/dashboard/revenue-chart",
    response_model=list[ChartPoint],
    summary="Дашборд: выручка для графика",
    dependencies=[ManagerOnly],
)
def dashboard_revenue_chart(service: ServiceDep, period: PeriodQuery = "month"):
    """Выручка по дням (неделя, месяц) или по месяцам (год).
    Дни без оплат тоже есть в ответе, с суммой 0."""
    return service.revenue_chart(period)


@router.get(
    "/reports/dashboard/top-room-types",
    response_model=list[RoomTypeRevenue],
    summary="Дашборд: самые доходные категории номеров",
    dependencies=[ManagerOnly],
)
def dashboard_top_room_types(
    service: ServiceDep,
    limit: Annotated[int, Query(ge=1, le=50, description="Сколько категорий вернуть")] = 5,
):
    """Категории номеров с наибольшей выручкой за всё время."""
    return service.top_room_types(limit)


@router.get(
    "/bookings/{booking_id}/invoice",
    summary="Печатная форма: счёт по брони (PDF)",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}, **error_responses(401, 403, 404)},
)
def booking_invoice(booking_id: int, service: ServiceDep, user: CurrentUser):
    """Счёт за проживание: гость, период, номера с ценой за ночь, итог, оплаты и остаток.
    Гость может скачать счёт только по своей брони."""
    pdf = service.booking_invoice(booking_id, user)
    return Response(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f"inline; filename=invoice-{booking_id}.pdf"},
    )
