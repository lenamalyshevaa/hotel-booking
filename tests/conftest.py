import os
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import make_url, text

# Ключ подписи JWT для тестов, если он не задан в окружении или .env
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest-only-0123456789")

from app.config import settings  # noqa: E402

# Тесты очищают все таблицы, поэтому работают только с отдельной тестовой базой.
# Если в DATABASE_URL указана обычная база, тесты не запустятся.
if "test" not in (make_url(settings.database_url).database or ""):
    pytest.exit(
        "Тесты запускаются только на тестовой базе: имя базы в DATABASE_URL "
        "должно содержать 'test', например hotel_booking_test",
        returncode=1,
    )

from app.database import SessionLocal, engine  # noqa: E402
from app.models import Room, RoomStatus, RoomType, User, UserRole  # noqa: E402
from app.schemas.booking import BookingCreate  # noqa: E402
from app.services import booking as booking_module  # noqa: E402
from app.services.booking import BookingService  # noqa: E402

TODAY = date.today()
TOMORROW = TODAY + timedelta(days=1)


def clear_tables():
    with engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE payments, booking_rooms, bookings, rooms, room_types, users "
                "RESTART IDENTITY CASCADE"
            )
        )


@pytest.fixture(scope="session", autouse=True)
def migrated_db():
    """Один раз за запуск применяем миграции: схема, триггеры и ограничения как в работе.
    И очищаем таблицы на случай, если в тестовой базе остались старые данные."""
    command.upgrade(Config(str(Path(__file__).parent.parent / "alembic.ini")), "head")
    clear_tables()


@pytest.fixture
def db():
    session = SessionLocal()
    yield session
    session.close()
    # После каждого теста очищаем таблицы, чтобы тесты не влияли друг на друга
    clear_tables()


@pytest.fixture
def service(db):
    return BookingService(db)


@pytest.fixture
def guest(db):
    # Настоящий bcrypt-хэш здесь не нужен: пароль в этих тестах не проверяется
    user = User(email="guest@test.ru", full_name="Тестовый Гость", password_hash="x", role=UserRole.guest)
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def admin(db):
    # Администратор: от его имени тесты создают брони и меняют статусы
    user = User(email="admin@test.ru", full_name="Тестовый Админ", password_hash="x", role=UserRole.admin)
    db.add(user)
    db.commit()
    return user


@pytest.fixture
def room_type(db):
    rt = RoomType(name="Стандарт", capacity=2, price_per_night=Decimal("2000.00"))
    db.add(rt)
    db.commit()
    return rt


@pytest.fixture
def rooms(db, room_type):
    """Три номера: 101 и 102 доступны, 103 на ремонте."""
    items = [
        Room(number="101", floor=1, room_type=room_type, status=RoomStatus.available),
        Room(number="102", floor=1, room_type=room_type, status=RoomStatus.available),
        Room(number="103", floor=1, room_type=room_type, status=RoomStatus.maintenance),
    ]
    db.add_all(items)
    db.commit()
    return items


@pytest.fixture
def make_booking(service, guest, admin, rooms):
    """Создать бронь через сервис. По умолчанию номер 101 с сегодня на 2 ночи (4000 руб.)."""

    def _make(room_ids=None, check_in=TODAY, nights=2):
        data = BookingCreate(
            guest_id=guest.id,
            room_ids=room_ids or [rooms[0].id],
            check_in=check_in,
            check_out=check_in + timedelta(days=nights),
        )
        return service.create(data, admin)

    return _make


@pytest.fixture
def notifications(monkeypatch):
    """Подменяем отправку уведомлений и запоминаем вызовы,
    чтобы проверить, что уведомления уходят только после успешного commit."""
    sent = []
    monkeypatch.setattr(
        booking_module,
        "notify_status_changed",
        lambda booking_id, old, new: sent.append((booking_id, old, new)),
    )
    monkeypatch.setattr(booking_module, "notify_payment_added", lambda *args: None)
    return sent
