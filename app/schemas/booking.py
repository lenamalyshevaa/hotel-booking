from datetime import date, datetime
from decimal import Decimal

from pydantic import ConfigDict, Field, model_validator

from app.models import BookingStatus, PaymentMethod
from app.schemas.common import Schema


class BookingCreate(Schema):
    # Гостю указывать не нужно: бронь оформляется на него самого.
    # Администратор указывает гостя, за которого оформляет бронь
    guest_id: int | None = Field(default=None, examples=[4])
    room_ids: list[int] = Field(min_length=1, max_length=10, examples=[[1]])
    check_in: date
    check_out: date

    @model_validator(mode="after")
    def check_dates_and_rooms(self):
        if self.check_out <= self.check_in:
            raise ValueError("check_out must be later than check_in")
        if self.check_in < date.today():
            raise ValueError("check_in cannot be in the past")
        if len(set(self.room_ids)) != len(self.room_ids):
            raise ValueError("room_ids must not contain duplicates")
        return self


class BookingRoomResponse(Schema):
    model_config = ConfigDict(from_attributes=True)

    room_id: int
    room_number: str
    room_type: str
    price_per_night: Decimal


class BookingGuest(Schema):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str


class BookingResponse(Schema):
    model_config = ConfigDict(from_attributes=True)

    id: int
    guest_id: int
    guest: BookingGuest
    check_in: date
    check_out: date
    nights: int
    status: BookingStatus
    total_price: Decimal
    created_at: datetime
    items: list[BookingRoomResponse]


class PaymentCreate(Schema):
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2, examples=["2500.00"])
    method: PaymentMethod


class PaymentResponse(Schema):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_id: int
    amount: Decimal
    method: PaymentMethod
    paid_at: datetime
