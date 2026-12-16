from sqlalchemy.orm import Session

from app.core.errors import ConflictError, ForbiddenError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models import User, UserRole
from app.repositories.user import UserRepository
from app.schemas.auth import UserRegister

# Одно сообщение и для неизвестного email, и для неверного пароля:
# иначе по ответу можно перебором узнать, какие email зарегистрированы
WRONG_CREDENTIALS = "Incorrect email or password"


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def register(self, data: UserRegister) -> User:
        if self.users.get_by_email(data.email) is not None:
            raise ConflictError(f"User with email {data.email} already exists", field="email")
        user = self.users.add(
            User(
                email=data.email,
                full_name=data.full_name,
                phone=data.phone,
                role=UserRole.guest,
                password_hash=hash_password(data.password),
            )
        )
        self.db.commit()
        return user

    def login(self, email: str, password: str) -> dict:
        user = self.users.get_by_email(email.lower())
        if user is None or not verify_password(password, user.password_hash):
            raise UnauthorizedError(WRONG_CREDENTIALS)
        if not user.is_active:
            raise ForbiddenError("Account is disabled")
        token = create_access_token(user.id, user.role.value)
        return {"access_token": token, "token_type": "bearer", "user": user}
