from datetime import date, datetime
from decimal import Decimal

from pydantic import ConfigDict, Field, model_validator

from app.models import BookingStatus
from app.schemas.common import Schema


class BookingCreate(Schema):
    guest_id: int = Field(examples=[4])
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
    price_per_night: Decimal


class BookingResponse(Schema):
    model_config = ConfigDict(from_attributes=True)

    id: int
    guest_id: int
    check_in: date
    check_out: date
    nights: int
    status: BookingStatus
    total_price: Decimal
    created_at: datetime
    items: list[BookingRoomResponse]
