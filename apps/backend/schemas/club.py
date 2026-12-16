from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CheckinRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seat_code: str
    room: str
    guest_name: str
    game_title: str
    started_at: datetime
    elapsed_minutes: int
    left_at: datetime | None = None
    is_present: bool
