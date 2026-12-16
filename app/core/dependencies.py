from typing import Annotated

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.errors import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.database import get_db
from app.models import User, UserRole
from app.repositories.user import UserRepository

# Берёт токен из заголовка Authorization: Bearer <token>.
# tokenUrl нужен Swagger: по нему работает кнопка Authorize.
# auto_error=False: если токена нет, ошибку выдаём сами в общем формате API
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


def get_current_user(
    token: Annotated[str | None, Depends(oauth2_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    if token is None:
        raise UnauthorizedError("Not authenticated")

    payload = decode_access_token(token)
    if payload is None or "sub" not in payload:
        raise UnauthorizedError("Could not validate credentials")

    # Пользователя берём из БД, а не только из токена: так сразу видно,
    # если его удалили, заблокировали или поменяли роль
    user = UserRepository(db).get(int(payload["sub"]))
    if user is None:
        raise UnauthorizedError("Could not validate credentials")
    if not user.is_active:
        raise ForbiddenError("Account is disabled")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_roles(*roles: UserRole):
    """Зависимость: пускает только пользователей с одной из ролей.

    Роли в проекте не вложены друг в друга (ТЗ, раздел 10): администратор
    работает на ресепшене, менеджер управляет фондом и отчётами, и у менеджера
    нет прав администратора. Поэтому проверяем по списку разрешённых ролей,
    а не по уровню «admin > manager > user»."""

    def role_checker(user: CurrentUser) -> User:
        if user.role not in roles:
            allowed = ", ".join(role.value for role in roles)
            raise ForbiddenError(f"Requires role: {allowed}")
        return user

    return role_checker


# Готовые зависимости для роутеров
ManagerOnly = Depends(require_roles(UserRole.manager))
AdminOnly = Depends(require_roles(UserRole.admin))
Staff = Depends(require_roles(UserRole.admin, UserRole.manager))
# Любой вошедший пользователь, роль не важна
Authenticated = Depends(get_current_user)
