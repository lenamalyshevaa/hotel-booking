from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import AdminOnly, CurrentUser, require_roles
from app.database import get_db
from app.models import BookingStatus, User, UserRole
from app.routers.deps import PaginationDep, SortingDep
from app.schemas.booking import BookingCreate, BookingResponse, PaymentCreate, PaymentResponse
from app.schemas.common import Page, error_responses
from app.services.booking import BookingService

router = APIRouter(prefix="/bookings", tags=["bookings"])


def get_service(db: Annotated[Session, Depends(get_db)]) -> BookingService:
    return BookingService(db)


ServiceDep = Annotated[BookingService, Depends(get_service)]

# Создавать и отменять брони могут гость (свои) и администратор (любые), менеджер нет
GuestOrAdmin = Annotated[User, Depends(require_roles(UserRole.guest, UserRole.admin))]


@router.post(
    "",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Создать бронь",
    responses=error_responses(400, 401, 403, 409),
)
def create_booking(data: BookingCreate, service: ServiceDep, user: GuestOrAdmin):
    """Создать бронь на один или несколько номеров.

    - **guest_id**: гость, на которого оформляется бронь. Гость бронирует на себя
      и guest_id не указывает (он берётся из токена), администратор указывает обязательно
    - **room_ids**: номера, хотя бы один
    - **check_in**, **check_out**: даты заезда и выезда, выезд позже заезда

    Стоимость считается автоматически: ночи × цена категории каждого номера.
    Если номер уже занят на эти даты активной бронью, возвращается 409."""
    return service.create(data, user)


@router.get(
    "",
    response_model=Page[BookingResponse],
    summary="Список броней",
    responses=error_responses(400, 401),
)
def list_bookings(
    service: ServiceDep,
    user: CurrentUser,
    page: PaginationDep,
    sort: SortingDep,
    guest_id: Annotated[int | None, Query(description="Брони гостя")] = None,
    booking_status: Annotated[
        BookingStatus | None, Query(alias="status", description="Фильтр по статусу")
    ] = None,
    date_from: Annotated[date | None, Query(description="Проживание после даты")] = None,
    date_to: Annotated[date | None, Query(description="Проживание до даты")] = None,
):
    """Брони с фильтрами, сортировкой и пагинацией. Гость видит только свои брони.

    date_from и date_to отбирают брони, которые пересекаются с этим периодом.
    Поля сортировки: id, check_in, total_price, created_at."""
    return service.get_many(
        page,
        sort,
        user,
        guest_id=guest_id,
        status=booking_status,
        date_from=date_from,
        date_to=date_to,
    )


@router.get(
    "/{booking_id}",
    response_model=BookingResponse,
    summary="Бронь по id",
    responses=error_responses(401, 403, 404),
)
def get_booking(booking_id: int, service: ServiceDep, user: CurrentUser):
    """Получить бронь по id вместе с номерами и ценами. Гостю чужая бронь не отдаётся (403)."""
    return service.get(booking_id, user)


# Смена статуса вынесена в отдельные действия, а не в общий PATCH:
# так у каждого действия свои проверки (ТЗ, раздел 11)


@router.post(
    "/{booking_id}/confirm",
    response_model=BookingResponse,
    summary="Подтвердить бронь",
    responses=error_responses(401, 403, 404, 409),
    dependencies=[AdminOnly],
)
def confirm_booking(booking_id: int, service: ServiceDep):
    """Подтвердить бронь. Возможно только из статуса pending, иначе 409."""
    return service.confirm(booking_id)


@router.post(
    "/{booking_id}/check-in",
    response_model=BookingResponse,
    summary="Заселение",
    responses=error_responses(400, 401, 403, 404, 409),
    dependencies=[AdminOnly],
)
def check_in_booking(booking_id: int, service: ServiceDep):
    """Заселить гостя. Возможно только из статуса confirmed (иначе 409)
    и не раньше даты заезда (иначе 400, CHECK_IN_TOO_EARLY)."""
    return service.check_in(booking_id)


@router.post(
    "/{booking_id}/check-out",
    response_model=BookingResponse,
    summary="Выселение",
    responses=error_responses(400, 401, 403, 404, 409),
    dependencies=[AdminOnly],
)
def check_out_booking(booking_id: int, service: ServiceDep):
    """Выселить гостя. Возможно только из статуса checked_in (иначе 409)
    и только при полной оплате (иначе 400, BOOKING_NOT_PAID). Номер освобождается."""
    return service.check_out(booking_id)


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingResponse,
    summary="Отменить бронь",
    responses=error_responses(400, 401, 403, 404, 409),
)
def cancel_booking(booking_id: int, service: ServiceDep, user: GuestOrAdmin):
    """Отменить бронь. Возможно из статусов pending и confirmed, иначе 409.
    Гость отменяет только свою бронь и только до дня заезда (иначе 400, CANCEL_TOO_LATE).
    Номер освобождается для новых броней."""
    return service.cancel(booking_id, user)


@router.post(
    "/{booking_id}/payments",
    response_model=PaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Зафиксировать оплату",
    responses=error_responses(400, 401, 403, 404),
    dependencies=[AdminOnly],
)
def add_payment(booking_id: int, data: PaymentCreate, service: ServiceDep):
    """Зафиксировать оплату по брони (полную или частичную).

    - сумма не больше остатка к оплате (иначе 400, PAYMENT_EXCEEDS_REMAINING)
    - отменённые и завершённые брони не оплачиваются (400, PAYMENT_NOT_ALLOWED)
    - оплата брони в статусе pending подтверждает её (статус confirmed)"""
    return service.add_payment(booking_id, data)


@router.get(
    "/{booking_id}/payments",
    response_model=list[PaymentResponse],
    summary="Оплаты по брони",
    responses=error_responses(401, 403, 404),
)
def list_payments(booking_id: int, service: ServiceDep, user: CurrentUser):
    """Все оплаты по брони в порядке поступления. Гостю только по своей брони."""
    return service.get_payments(booking_id, user)
