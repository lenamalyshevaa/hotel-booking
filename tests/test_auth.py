"""Аутентификация и права доступа через HTTP: токены, роли, чужие брони (IDOR)."""

from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models import User, UserRole
from tests.conftest import TODAY, TOMORROW

PASSWORD = "Password123!"
# bcrypt специально медленный, поэтому хэшируем пароль один раз на все тесты
PASSWORD_HASH = hash_password(PASSWORD)


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def make_user(db):
    """Пользователь с настоящим bcrypt-хэшем, чтобы можно было войти."""

    def _make(email, role=UserRole.guest, is_active=True):
        user = User(
            email=email,
            full_name=email.split("@")[0],
            password_hash=PASSWORD_HASH,
            role=role,
            is_active=is_active,
        )
        db.add(user)
        db.commit()
        return user

    return _make


def auth(user: User) -> dict:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role.value)}"}


@pytest.fixture
def users(make_user):
    return {
        "guest": make_user("guest1@test.ru"),
        "guest2": make_user("guest2@test.ru"),
        "admin": make_user("admin1@test.ru", UserRole.admin),
        "manager": make_user("manager1@test.ru", UserRole.manager),
    }


# Регистрация и вход


def test_register_creates_guest(client, db):
    response = client.post(
        "/auth/register",
        json={"email": "New@Test.ru", "password": PASSWORD, "full_name": "Новый Гость", "role": "manager"},
    )
    assert response.status_code == 201
    body = response.json()
    # Роль выбрать нельзя: поле role в регистрации игнорируется
    assert body["role"] == "guest"
    assert body["email"] == "new@test.ru"
    assert "password" not in body and "password_hash" not in body
    # В БД хранится хэш, а не сам пароль
    user = db.get(User, body["id"])
    assert user.password_hash != PASSWORD and user.password_hash.startswith("$2b$")


def test_register_duplicate_email(client, users):
    response = client.post(
        "/auth/register", json={"email": "guest1@test.ru", "password": PASSWORD, "full_name": "Копия"}
    )
    assert response.status_code == 409
    assert response.json()["field"] == "email"


def test_register_short_password(client):
    response = client.post("/auth/register", json={"email": "a@test.ru", "password": "123", "full_name": "А"})
    assert response.status_code == 422


def test_login_and_me(client, users):
    response = client.post("/auth/login", data={"username": "guest1@test.ru", "password": PASSWORD})
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "guest1@test.ru"

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200
    assert me.json()["id"] == users["guest"].id


def test_token_payload_has_no_secrets(client, users):
    token = client.post("/auth/login", data={"username": "guest1@test.ru", "password": PASSWORD}).json()[
        "access_token"
    ]
    payload = jwt.decode(token, options={"verify_signature": False})
    assert payload["sub"] == str(users["guest"].id)
    assert payload["role"] == "guest"
    assert set(payload) == {"sub", "role", "iat", "exp"}
    # Срок жизни из настроек (30 минут)
    assert payload["exp"] - payload["iat"] == settings.access_token_expire_minutes * 60


def test_wrong_password_and_unknown_email_look_the_same(client, users):
    wrong_password = client.post("/auth/login", data={"username": "guest1@test.ru", "password": "Wrong123!"})
    unknown_email = client.post("/auth/login", data={"username": "nobody@test.ru", "password": PASSWORD})
    assert wrong_password.status_code == unknown_email.status_code == 401
    # Одинаковый ответ: по нему нельзя понять, зарегистрирован ли email
    assert wrong_password.json() == unknown_email.json()


def test_disabled_user_cannot_login_and_token_stops_working(client, make_user, db):
    user = make_user("blocked@test.ru")
    headers = auth(user)
    assert client.get("/auth/me", headers=headers).status_code == 200

    user.is_active = False
    db.commit()
    assert client.post("/auth/login", data={"username": "blocked@test.ru", "password": PASSWORD}).status_code == 403
    assert client.get("/auth/me", headers=headers).status_code == 403


# Неверные токены


def test_no_token(client):
    response = client.get("/auth/me")
    assert response.status_code == 401
    assert response.json()["error_code"] == "UNAUTHORIZED"
    assert response.headers["WWW-Authenticate"] == "Bearer"


def make_token(user_id: int, key: str, minutes: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user_id), "role": "guest", "iat": now, "exp": now + timedelta(minutes=minutes)}
    return jwt.encode(payload, key, algorithm="HS256")


@pytest.mark.parametrize(
    "token",
    [
        "not-a-jwt",
        pytest.param("expired", id="expired"),
        pytest.param("other-key", id="other-key"),
        pytest.param("unknown-user", id="unknown-user"),
    ],
)
def test_invalid_tokens(client, users, token):
    if token == "expired":
        token = make_token(users["guest"].id, settings.secret_key, minutes=-1)
    elif token == "other-key":
        # Подделка: токен подписан чужим ключом
        token = make_token(users["manager"].id, "attacker-key-attacker-key-attacker-key", minutes=30)
    elif token == "unknown-user":
        token = make_token(999999, settings.secret_key, minutes=30)
    response = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


# Права ролей (матрица прав из ТЗ, раздел 10)


@pytest.mark.parametrize(
    ("role", "method", "path", "expected"),
    [
        # Категории номеров видят все, меняет только менеджер
        ("guest", "GET", "/room-types", 200),
        ("guest", "POST", "/room-types", 403),
        ("admin", "POST", "/room-types", 403),
        # Номерной фонд: персонал
        ("guest", "GET", "/rooms", 403),
        ("admin", "GET", "/rooms", 200),
        ("manager", "GET", "/rooms", 200),
        ("admin", "DELETE", "/rooms/1", 403),
        # Учётные записи: только менеджер
        ("guest", "GET", "/users", 403),
        ("admin", "GET", "/users", 403),
        ("manager", "GET", "/users", 200),
        # Статистика и отчёты: только менеджер
        ("guest", "GET", "/stats/rooms", 403),
        ("admin", "GET", "/reports/dashboard/kpi", 403),
        ("manager", "GET", "/reports/dashboard/kpi", 200),
        ("admin", "GET", "/reports/revenue-by-month?format=csv", 403),
        # Действия с бронями: администратор
        ("guest", "POST", "/bookings/1/confirm", 403),
        ("manager", "POST", "/bookings/1/confirm", 403),
        ("manager", "POST", "/bookings/1/payments", 403),
        # Менеджер брони не создаёт и не отменяет
        ("manager", "POST", "/bookings", 403),
        ("manager", "POST", "/bookings/1/cancel", 403),
    ],
)
def test_role_access(client, users, role, method, path, expected):
    response = client.request(method, path, headers=auth(users[role]), json={})
    assert response.status_code == expected, response.text
    if expected == 403:
        assert response.json()["error_code"] == "FORBIDDEN"


def test_endpoints_require_token(client):
    for method, path in [("GET", "/room-types"), ("GET", "/bookings"), ("GET", "/users"), ("POST", "/bookings")]:
        assert client.request(method, path, json={}).status_code == 401, path


# Брони: гость работает только со своими (IDOR)


@pytest.fixture
def guest_booking(client, users, rooms):
    """Бронь гостя guest1 на завтра, создана им самим без guest_id."""
    response = client.post(
        "/bookings",
        headers=auth(users["guest"]),
        json={"room_ids": [rooms[0].id], "check_in": str(TOMORROW), "check_out": str(TOMORROW + timedelta(days=2))},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_guest_books_for_himself(guest_booking, users):
    assert guest_booking["guest_id"] == users["guest"].id


def test_guest_cannot_book_for_another_guest(client, users, rooms):
    response = client.post(
        "/bookings",
        headers=auth(users["guest"]),
        json={
            "guest_id": users["guest2"].id,
            "room_ids": [rooms[0].id],
            "check_in": str(TOMORROW),
            "check_out": str(TOMORROW + timedelta(days=1)),
        },
    )
    assert response.status_code == 403


def test_admin_must_choose_guest(client, users, rooms):
    data = {"room_ids": [rooms[0].id], "check_in": str(TOMORROW), "check_out": str(TOMORROW + timedelta(days=1))}
    response = client.post("/bookings", headers=auth(users["admin"]), json=data)
    assert response.status_code == 400
    assert response.json()["field"] == "guest_id"

    data["guest_id"] = users["guest2"].id
    response = client.post("/bookings", headers=auth(users["admin"]), json=data)
    assert response.status_code == 201
    assert response.json()["guest_id"] == users["guest2"].id


@pytest.mark.parametrize("path", ["/bookings/{id}", "/bookings/{id}/payments", "/bookings/{id}/invoice"])
def test_other_guest_cannot_read_booking(client, users, guest_booking, path):
    url = path.format(id=guest_booking["id"])
    assert client.get(url, headers=auth(users["guest2"])).status_code == 403
    # Владелец и персонал видят
    assert client.get(url, headers=auth(users["guest"])).status_code == 200
    assert client.get(url, headers=auth(users["manager"])).status_code == 200


def test_guest_list_contains_only_own_bookings(client, users, guest_booking):
    # Даже если гость явно попросит брони другого гостя, получит только свои
    response = client.get(f"/bookings?guest_id={users['guest2'].id}", headers=auth(users["guest"]))
    assert response.status_code == 200
    assert [b["id"] for b in response.json()["items"]] == [guest_booking["id"]]

    other = client.get("/bookings", headers=auth(users["guest2"])).json()
    assert other["total"] == 0

    staff = client.get("/bookings", headers=auth(users["admin"])).json()
    assert staff["total"] == 1


def test_other_guest_cannot_cancel(client, users, guest_booking):
    response = client.post(f"/bookings/{guest_booking['id']}/cancel", headers=auth(users["guest2"]))
    assert response.status_code == 403
    response = client.post(f"/bookings/{guest_booking['id']}/cancel", headers=auth(users["guest"]))
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"


def test_guest_cannot_cancel_on_arrival_day(client, users, rooms):
    # Бронь на сегодня: гостю отменять уже поздно, администратору можно
    response = client.post(
        "/bookings",
        headers=auth(users["guest"]),
        json={"room_ids": [rooms[0].id], "check_in": str(TODAY), "check_out": str(TOMORROW)},
    )
    booking_id = response.json()["id"]

    response = client.post(f"/bookings/{booking_id}/cancel", headers=auth(users["guest"]))
    assert response.status_code == 400
    assert response.json()["error_code"] == "CANCEL_TOO_LATE"

    response = client.post(f"/bookings/{booking_id}/cancel", headers=auth(users["admin"]))
    assert response.status_code == 200


# Защита от SQL-инъекций и XSS на уровне API


@pytest.mark.parametrize("payload", ["' OR '1'='1", "' OR 1=1 --", "'; DROP TABLE users; --"])
def test_sql_injection_in_login_and_search(client, users, payload):
    response = client.post("/auth/login", data={"username": payload, "password": payload})
    assert response.status_code == 401
    # Поиск: ORM передаёт строку параметром, она ищется как обычный текст
    response = client.get(f"/users?search={payload}", headers=auth(users["manager"]))
    assert response.status_code == 200
    assert response.json()["total"] == 0
    # Таблица на месте
    assert client.get("/users", headers=auth(users["manager"])).json()["total"] == 4
