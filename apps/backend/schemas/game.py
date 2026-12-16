from pydantic import BaseModel, ConfigDict, Field


class GamePayload(BaseModel):
    """Поля игры, которые фронтенд отправляет в POST/PUT /api/games."""

    model_config = ConfigDict(str_strip_whitespace=True, from_attributes=True)

    title: str = Field(min_length=1, max_length=100)
    genre: str = Field(min_length=1, max_length=30)
    price: int = Field(ge=0)
    rating: float = Field(ge=0, le=5)
    match_format: str = Field(min_length=1, max_length=20)
    is_hot: bool = False


class GameRead(GamePayload):
    id: int
    cover_url: str | None = None
    user_id: str | None = None
