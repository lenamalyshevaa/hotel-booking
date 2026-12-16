from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.dependencies import CurrentUser
from app.database import get_db
from app.schemas.auth import LoginResponse, UserRegister
from app.schemas.common import error_responses
from app.schemas.user import UserResponse
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


def get_service(db: Annotated[Session, Depends(get_db)]) -> AuthService:
    return AuthService(db)


ServiceDep = Annotated[AuthService, Depends(get_service)]


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Регистрация гостя",
    responses=error_responses(409),
)
def register(data: UserRegister, service: ServiceDep):
    """Создать учётную запись гостя. Пароль хранится только как bcrypt-хэш.
    Если email уже занят, возвращается 409."""
    return service.register(data)


@router.post(
    "/login",
    response_model=LoginResponse,
    summary="Вход, выдача JWT",
    responses=error_responses(401, 403),
)
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], service: ServiceDep):
    """Вход по email и паролю. Данные передаются формой (application/x-www-form-urlencoded):
    **username** это email, **password** это пароль. Так же их отправляет кнопка
    Authorize в Swagger.

    В ответе токен для заголовка `Authorization: Bearer <token>` и данные пользователя.
    При неверном email или пароле 401 с одинаковым сообщением, для заблокированного 403."""
    return service.login(form.username, form.password)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Текущий пользователь",
    responses=error_responses(401),
)
def me(user: CurrentUser):
    """Пользователь, которому выдан токен."""
    return user
