"""Поиск свободных номеров на даты: GET /rooms/available."""

from datetime import timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.main import app
from app.models import Room, RoomStatus, RoomType
from tests.conftest import TODAY

URL = "/rooms/available"


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def headers(guest):
    # Ищет гость: поиск должен быть доступен не только сотрудникам
    return {"Authorization": f"Bearer {create_access_token(guest.id, guest.role.value)}"}


def search(client, headers, check_in, nights=2, **params):
    params["check_in"] = check_in.isoformat()
    params["check_out"] = (check_in + timedelta(days=nights)).isoformat()
    return client.get(URL, params=params, headers=headers)


def numbers(response) -> list[str]:
    assert response.status_code == 200, response.json()
    return [room["number"] for room in response.json()["items"]]


def test_free_rooms_without_maintenance(client, headers, rooms):
    response = search(client, headers, TODAY, nights=3)
    body = response.json()
    # 103 на ремонте и в поиск не попадает
    assert numbers(response) == ["101", "102"]
    assert body["nights"] == 3
    assert body["total"] == 2
    # Стоимость за всё проживание: 3 ночи по 2000
    assert Decimal(body["items"][0]["total_price"]) == Decimal("6000.00")
    assert body["items"][0]["room_type"]["name"] == "Стандарт"


def test_booked_room_is_not_free(client, headers, rooms, make_booking):
    make_booking(check_in=TODAY, nights=2)  # 101 занят сегодня и завтра
    assert numbers(search(client, headers, TODAY)) == ["102"]
    # Пересечение только в одну ночь тоже делает номер занятым
    assert numbers(search(client, headers, TODAY + timedelta(days=1))) == ["102"]


def test_check_out_day_is_free_for_next_guest(client, headers, rooms, make_booking):
    make_booking(check_in=TODAY, nights=2)  # выезд послезавтра
    # Заезд в день выезда предыдущего гостя возможен
    assert numbers(search(client, headers, TODAY + timedelta(days=2))) == ["101", "102"]


def test_cancelled_booking_frees_room(client, headers, rooms, make_booking, service, admin):
    booking = make_booking(check_in=TODAY, nights=2)
    service.cancel(booking.id, admin)
    assert numbers(search(client, headers, TODAY)) == ["101", "102"]


def test_capacity_and_room_type_filters(client, headers, rooms, db):
    lux = RoomType(name="Люкс", capacity=4, price_per_night=Decimal("5000.00"))
    db.add(Room(number="201", floor=2, room_type=lux, status=RoomStatus.available))
    db.commit()

    # Сначала дешёвые номера
    assert numbers(search(client, headers, TODAY)) == ["101", "102", "201"]
    # В Стандарт помещаются двое, троих возьмёт только Люкс
    assert numbers(search(client, headers, TODAY, capacity=3)) == ["201"]
    assert numbers(search(client, headers, TODAY, capacity=2)) == ["101", "102", "201"]
    assert numbers(search(client, headers, TODAY, room_type_id=lux.id)) == ["201"]
    assert numbers(search(client, headers, TODAY, capacity=5)) == []


@pytest.mark.parametrize(
    ("check_in", "nights", "field"),
    [
        (TODAY, 0, "check_out"),  # выезд в день заезда
        (TODAY + timedelta(days=3), -1, "check_out"),  # выезд раньше заезда
        (TODAY - timedelta(days=1), 2, "check_in"),  # заезд в прошлом
    ],
)
def test_bad_dates(client, headers, rooms, check_in, nights, field):
    response = search(client, headers, check_in, nights=nights)
    assert response.status_code == 400
    assert response.json()["error_code"] == "VALIDATION_ERROR"
    assert response.json()["field"] == field


def test_dates_are_required(client, headers):
    response = client.get(URL, params={"check_in": TODAY.isoformat()}, headers=headers)
    assert response.status_code == 422


def test_needs_login(client, rooms):
    response = client.get(URL, params={"check_in": TODAY.isoformat(), "check_out": "2100-01-01"})
    assert response.status_code == 401


def test_guest_still_cannot_list_all_rooms(client, headers, rooms):
    # Отдельный роутер для поиска не открыл гостю весь номерной фонд
    assert client.get("/rooms", headers=headers).status_code == 403
    assert client.get(f"/rooms/{rooms[0].id}", headers=headers).status_code == 403
