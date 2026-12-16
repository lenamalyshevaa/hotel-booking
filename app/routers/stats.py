from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import ManagerOnly
from app.database import get_db
from app.schemas.common import error_responses
from app.schemas.stats import BookingStats, RoomStats
from app.services.stats import StatsService

router = APIRouter(
    tags=["stats"], dependencies=[ManagerOnly], responses=error_responses(401, 403)
)


def get_service(db: Annotated[Session, Depends(get_db)]) -> StatsService:
    return StatsService(db)


ServiceDep = Annotated[StatsService, Depends(get_service)]


@router.get("/stats/rooms", response_model=RoomStats, summary="Статистика номерного фонда")
def room_stats(service: ServiceDep):
    """Всего номеров, средняя цена за ночь, количество номеров по состояниям и по категориям."""
    return service.rooms()


@router.get("/stats/bookings", response_model=BookingStats, summary="Статистика броней")
def booking_stats(service: ServiceDep):
    """Всего броней, выручка и средняя стоимость (без отменённых), средняя длительность,
    количество и сумма броней по статусам."""
    return service.bookings()
