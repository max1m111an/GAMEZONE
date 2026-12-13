from datetime import time

from pydantic import BaseModel, ConfigDict, Field


class GameServicePayload(BaseModel):
    """Поля связки, которые фронтенд отправляет в POST/PUT /api/game-services."""

    model_config = ConfigDict(str_strip_whitespace=True, from_attributes=True)

    game_id: int = Field(gt=0)
    service_id: int = Field(gt=0)
    session_time: time
    room: str = Field(min_length=1, max_length=100)


class GameServiceRead(GameServicePayload):
    id: int
    user_id: str | None = None
    game_title: str | None = None
    service_title: str | None = None
