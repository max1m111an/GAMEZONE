from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from .game import GameRead


class FavoriteCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    game_id: int = Field(gt=0, le=2147483647)


class FavoriteRead(BaseModel):
    game_id: int
    created_at: datetime
    game: GameRead
