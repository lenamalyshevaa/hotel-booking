from datetime import timedelta
from decimal import Decimal

import pytest
from sqlalchemy import func, select

from app.core.errors import BadRequestError, RoomsAlreadyBookedError
from app.models import Booking, BookingStatus
from tests.conftest import TODAY


def bookings_count(db) -> int:
    return db.scalar(select(func.count()).select_from(Booking))


def test_create_booking_calculates_total(make_booking):
    booking = make_booking(nights=3)

    assert booking.status == BookingStatus.pending
    assert booking.total_price == Decimal("6000.00")  # 3 ночи по 2000
    assert len(booking.items) == 1


def test_create_booking_for_two_rooms(make_booking, rooms):
    booking = make_booking(room_ids=[rooms[0].id, rooms[1].id], nights=2)

    assert booking.total_price == Decimal("8000.00")  # 2 номера x 2 ночи x 2000
    assert {item.room_id for item in booking.items} == {rooms[0].id, rooms[1].id}


def test_busy_room_is_rejected(make_booking, rooms):
    make_booking(room_ids=[rooms[0].id])

    with pytest.raises(RoomsAlreadyBookedError) as error:
        make_booking(room_ids=[rooms[0].id], check_in=TODAY + timedelta(days=1))

    assert error.value.status_code == 409
    assert error.value.context == {"room_ids": [rooms[0].id]}


def test_failed_booking_is_rolled_back_completely(db, make_booking, rooms):
    """Бронь на свободный 102 и занятый 101 не создаётся целиком:
    не должно остаться брони только на 102."""
    make_booking(room_ids=[rooms[0].id])

    with pytest.raises(RoomsAlreadyBookedError):
        make_booking(room_ids=[rooms[1].id, rooms[0].id])

    assert bookings_count(db) == 1
    # 102 так и остался свободным: его можно забронировать
    make_booking(room_ids=[rooms[1].id])
    assert bookings_count(db) == 2


def test_checkout_day_can_be_next_check_in(make_booking, rooms):
    """Интервал полуоткрытый: день выезда одного гостя может быть днём заезда следующего."""
    make_booking(room_ids=[rooms[0].id], nights=2)

    booking = make_booking(room_ids=[rooms[0].id], check_in=TODAY + timedelta(days=2))

    assert booking.id is not None


def test_maintenance_room_is_rejected(make_booking, rooms):
    with pytest.raises(BadRequestError) as error:
        make_booking(room_ids=[rooms[2].id])

    assert error.value.field == "room_ids"


def test_cancelled_booking_frees_room(service, make_booking, rooms, notifications, admin):
    booking = make_booking(room_ids=[rooms[0].id])
    service.cancel(booking.id, admin)

    again = make_booking(room_ids=[rooms[0].id])

    assert again.status == BookingStatus.pending
