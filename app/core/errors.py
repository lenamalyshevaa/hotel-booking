class AppError(Exception):
    status_code = 400
    error_code = "VALIDATION_ERROR"

    def __init__(self, detail: str, field: str | None = None, context: dict | None = None) -> None:
        super().__init__(detail)
        self.detail = detail
        self.field = field
        # Дополнительные данные об ошибке для клиента (например, текущий статус брони)
        self.context = context


class BadRequestError(AppError):
    status_code = 400
    error_code = "VALIDATION_ERROR"


def check_range(low, high, low_field: str, high_field: str) -> None:
    if low is not None and high is not None and low > high:
        raise BadRequestError(f"{low_field} cannot be greater than {high_field}", field=low_field)


class NotFoundError(AppError):
    status_code = 404
    error_code = "NOT_FOUND"


class ConflictError(AppError):
    status_code = 409
    error_code = "CONFLICT"


class UnauthorizedError(AppError):
    """Нет токена, токен неверный или истёк (401)."""

    status_code = 401
    error_code = "UNAUTHORIZED"


class ForbiddenError(AppError):
    """Пользователь известен, но этого действия ему делать нельзя (403)."""

    status_code = 403
    error_code = "FORBIDDEN"


# Бизнес-ошибки: запрос составлен правильно, но нарушает правило предметной области.
# У каждой свой error_code, чтобы клиент мог отличить одну ошибку от другой
# и показать пользователю понятное сообщение.


class BusinessError(AppError):
    """Базовый класс для нарушений бизнес-правил (400)."""

    status_code = 400
    error_code = "BUSINESS_RULE_VIOLATION"


class InvalidStatusTransitionError(BusinessError):
    """Переход статуса брони не разрешён правилами (например, заселить отменённую бронь)."""

    status_code = 409
    error_code = "INVALID_STATUS_TRANSITION"

    def __init__(self, booking_id: int, current_status: str, new_status: str) -> None:
        super().__init__(
            f"Booking {booking_id} cannot change status from {current_status} to {new_status}",
            context={"current_status": current_status, "new_status": new_status},
        )


class RoomsAlreadyBookedError(BusinessError):
    """Номер уже занят активной бронью на пересекающиеся даты."""

    status_code = 409
    error_code = "ROOMS_ALREADY_BOOKED"

    def __init__(self, room_ids: list[int]) -> None:
        super().__init__(
            f"Rooms are already booked for these dates: {', '.join(map(str, sorted(room_ids)))}",
            field="room_ids",
            context={"room_ids": sorted(room_ids)},
        )


class CheckInTooEarlyError(BusinessError):
    """Заселение раньше даты заезда."""

    error_code = "CHECK_IN_TOO_EARLY"

    def __init__(self, booking_id: int, check_in: str) -> None:
        super().__init__(
            f"Booking {booking_id}: check-in is not possible before {check_in}",
            context={"check_in": check_in},
        )


class BookingNotPaidError(BusinessError):
    """Выселение при неполной оплате."""

    error_code = "BOOKING_NOT_PAID"

    def __init__(self, booking_id: int, remaining: str) -> None:
        super().__init__(
            f"Booking {booking_id} is not fully paid, remaining {remaining}",
            context={"remaining": remaining},
        )


class PaymentNotAllowedError(BusinessError):
    """Оплата по завершённой или отменённой брони."""

    error_code = "PAYMENT_NOT_ALLOWED"

    def __init__(self, booking_id: int, status: str) -> None:
        super().__init__(
            f"Payments are not accepted for booking {booking_id} in status {status}",
            context={"status": status},
        )


class PaymentExceedsRemainingError(BusinessError):
    """Сумма оплаты больше остатка к оплате."""

    error_code = "PAYMENT_EXCEEDS_REMAINING"

    def __init__(self, amount: str, remaining: str) -> None:
        super().__init__(
            f"Payment amount {amount} exceeds remaining amount {remaining}",
            field="amount",
            context={"amount": amount, "remaining": remaining},
        )


class CancelTooLateError(BusinessError):
    """Гость отменяет бронь в день заезда или позже (правило 5 из ТЗ)."""

    error_code = "CANCEL_TOO_LATE"

    def __init__(self, booking_id: int, check_in: str) -> None:
        super().__init__(
            f"Booking {booking_id} can be cancelled by the guest only before {check_in}",
            context={"check_in": check_in},
        )
