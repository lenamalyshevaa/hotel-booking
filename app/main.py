import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app import models  # noqa: F401
from app.config import settings
from app.core.errors import AppError
from app.routers import auth, bookings, health, reports, room_types, rooms, stats, users

logger = logging.getLogger(__name__)

# Сообщения приложения уровня INFO (например, события броней после commit)
# выводим в консоль. Настраиваем только логгер "app", а не корневой,
# чтобы не дублировать логи uvicorn и SQL-запросы при SQL_ECHO=true
app_logger = logging.getLogger("app")
app_logger.setLevel(logging.INFO)
if not app_logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(levelname)s:     %(name)s - %(message)s"))
    app_logger.addHandler(handler)

app = FastAPI(
    title=settings.app_name,
    description=(
        "Система бронирования номеров отеля: номерной фонд, поиск свободных "
        "номеров, бронирование, заселение/выселение, оплаты и отчёты."
    ),
    version="0.8.0",
    openapi_tags=[
        {"name": "auth", "description": "Регистрация, вход и текущий пользователь (JWT)"},
        {"name": "room-types", "description": "Категории номеров (справочник)"},
        {"name": "rooms", "description": "Номерной фонд"},
        {"name": "users", "description": "Пользователи: гости и персонал"},
        {"name": "bookings", "description": "Брони"},
        {"name": "stats", "description": "Статистика"},
        {"name": "reports", "description": "Отчёты: экспорт в CSV и Excel, печатные формы в PDF"},
        {"name": "service", "description": "Служебные эндпоинты"},
    ],
)

# Frontend работает на другом порту (5173), а браузер без этих заголовков
# блокирует запросы к API с чужого адреса.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


def error_body(
    detail: str, error_code: str, field: str | None = None, context: dict | None = None
) -> dict:
    body = {"detail": detail, "error_code": error_code}
    if field is not None:
        body["field"] = field
    if context is not None:
        body["context"] = context
    return body


# Все ошибки приложения, в том числе бизнес-ошибки (BusinessError и наследники),
# обрабатываются здесь: код ответа и error_code берутся из класса исключения
@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    # Для 401 по стандарту OAuth2 сообщаем клиенту, какой нужен токен
    headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
    return JSONResponse(
        status_code=exc.status_code,
        content=error_body(exc.detail, exc.error_code, exc.field, exc.context),
        headers=headers,
    )


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    logger.warning("Integrity error on %s %s: %s", request.method, request.url.path, exc.orig)
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content=error_body("Operation violates a database constraint", "CONFLICT"),
    )


@app.exception_handler(Exception)
async def internal_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_body("Internal server error", "INTERNAL_ERROR"),
    )


app.include_router(auth.router)
app.include_router(room_types.router)
app.include_router(rooms.search_router)
app.include_router(rooms.router)
app.include_router(users.router)
app.include_router(bookings.router)
app.include_router(stats.router)
app.include_router(reports.router)
app.include_router(health.router)
