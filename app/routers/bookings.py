from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import BookingStatus
from app.routers.deps import PaginationDep, SortingDep
from app.schemas.booking import BookingCreate, BookingResponse
from app.schemas.common import Page, error_responses
from app.services.booking import BookingService

router = APIRouter(prefix="/bookings", tags=["bookings"])


def get_service(db: Annotated[Session, Depends(get_db)]) -> BookingService:
    return BookingService(db)


ServiceDep = Annotated[BookingService, Depends(get_service)]


@router.post(
    "",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Создать бронь",
    responses=error_responses(400, 409),
)
def create_booking(data: BookingCreate, service: ServiceDep):
    """Создать бронь на один или несколько номеров.

    - **guest_id**: гость, на которого оформляется бронь
    - **room_ids**: номера, хотя бы один
    - **check_in**, **check_out**: даты заезда и выезда, выезд позже заезда

    Стоимость считается автоматически: ночи × цена категории каждого номера.
    Если номер уже занят на эти даты активной бронью, возвращается 409."""
    return service.create(data)


@router.get(
    "",
    response_model=Page[BookingResponse],
    summary="Список броней",
    responses=error_responses(400),
)
def list_bookings(
    service: ServiceDep,
    page: PaginationDep,
    sort: SortingDep,
    guest_id: Annotated[int | None, Query(description="Брони гостя")] = None,
    booking_status: Annotated[
        BookingStatus | None, Query(alias="status", description="Фильтр по статусу")
    ] = None,
    date_from: Annotated[date | None, Query(description="Проживание после даты")] = None,
    date_to: Annotated[date | None, Query(description="Проживание до даты")] = None,
):
    """Брони с фильтрами, сортировкой и пагинацией.

    date_from и date_to отбирают брони, которые пересекаются с этим периодом.
    Поля сортировки: id, check_in, total_price, created_at."""
    return service.get_many(
        page,
        sort,
        guest_id=guest_id,
        status=booking_status,
        date_from=date_from,
        date_to=date_to,
    )


@router.get(
    "/{booking_id}",
    response_model=BookingResponse,
    summary="Бронь по id",
    responses=error_responses(404),
)
def get_booking(booking_id: int, service: ServiceDep):
    """Получить бронь по id вместе с номерами и ценами."""
    return service.get(booking_id)
