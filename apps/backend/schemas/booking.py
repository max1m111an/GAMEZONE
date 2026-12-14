from datetime import date, datetime, time
from typing import Literal

from pydantic import ConfigDict, Field, PositiveInt, field_validator

from .game_service import GameServicePayload


class BookingCreate(GameServicePayload):
    model_config = ConfigDict(extra="forbid")

    session_date: date
    game_id: int = Field(gt=0, le=2147483647)
    service_id: int = Field(gt=0, le=2147483647)

    @field_validator("session_time")
    @classmethod
    def local_time(cls, value: time) -> time:
        if value.tzinfo is not None:
            raise ValueError("Укажите местное время клуба без часового пояса")
        return value


class BookingRead(BookingCreate):
    id: PositiveInt
    game_title: str
    service_title: str
    status: Literal["active", "cancelled"]
    created_at: datetime
