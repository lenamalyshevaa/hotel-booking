from app.schemas.common import Schema
from app.schemas.user import Email, FullName, Password, Phone, UserResponse


class UserRegister(Schema):
    """Самостоятельная регистрация: роль всегда «гость», выбрать её нельзя.
    Сотрудников создаёт менеджер через POST /users."""

    email: Email
    password: Password
    full_name: FullName
    phone: Phone | None = None


class LoginResponse(Schema):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
