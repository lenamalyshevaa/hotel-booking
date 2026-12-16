from decimal import Decimal

import pytest

from app.core.errors import NotFoundError, PaymentExceedsRemainingError, PaymentNotAllowedError
from app.models import BookingStatus, PaymentMethod
from app.schemas.booking import PaymentCreate


def payment(amount, method=PaymentMethod.card):
    return PaymentCreate(amount=Decimal(amount), method=method)


def test_payment_confirms_pending_booking(service, make_booking, notifications, admin):
    booking = make_booking()  # 4000 руб.

    result = service.add_payment(booking.id, payment("1000"))

    assert result.amount == Decimal("1000.00")
    assert service.get(booking.id, admin).status == BookingStatus.confirmed
    assert notifications == [(booking.id, BookingStatus.pending, BookingStatus.confirmed)]


def test_payment_for_confirmed_booking_keeps_status(service, make_booking, notifications, admin):
    booking = make_booking()
    service.add_payment(booking.id, payment("1000"))

    service.add_payment(booking.id, payment("3000", PaymentMethod.cash))

    assert service.get(booking.id, admin).status == BookingStatus.confirmed
    assert [p.amount for p in service.get_payments(booking.id, admin)] == [Decimal("1000.00"), Decimal("3000.00")]


def test_overpayment_is_rejected_and_nothing_saved(service, make_booking, notifications, admin):
    booking = make_booking()  # 4000 руб.
    service.add_payment(booking.id, payment("3000"))

    with pytest.raises(PaymentExceedsRemainingError) as error:
        service.add_payment(booking.id, payment("1500"))

    assert error.value.field == "amount"
    assert error.value.context == {"amount": "1500", "remaining": "1000.00"}
    assert len(service.get_payments(booking.id, admin)) == 1


def test_overpayment_of_pending_booking_does_not_confirm_it(service, make_booking, notifications, admin):
    """Откат: ошибка в оплате не должна оставить бронь подтверждённой."""
    booking = make_booking()

    with pytest.raises(PaymentExceedsRemainingError):
        service.add_payment(booking.id, payment("5000"))

    assert service.get(booking.id, admin).status == BookingStatus.pending
    assert service.get_payments(booking.id, admin) == []
    assert notifications == []


def test_payment_for_cancelled_booking(service, make_booking, notifications, admin):
    booking = make_booking()
    service.cancel(booking.id, admin)

    with pytest.raises(PaymentNotAllowedError):
        service.add_payment(booking.id, payment("100"))


def test_payment_for_missing_booking(service):
    with pytest.raises(NotFoundError):
        service.add_payment(999, payment("100"))


def test_payment_amount_must_be_positive():
    with pytest.raises(ValueError):
        payment("0")
