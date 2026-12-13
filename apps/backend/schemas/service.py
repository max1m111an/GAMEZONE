from pydantic import BaseModel, ConfigDict, Field


class ServicePayload(BaseModel):
    """Поля услуги, которые фронтенд отправляет в POST/PUT /api/services."""

    model_config = ConfigDict(str_strip_whitespace=True, from_attributes=True)

    title: str = Field(min_length=1, max_length=100)
    icon: str = Field(min_length=1, max_length=30)
    description: str = Field(min_length=1)
    price: int = Field(ge=0)
    duration_min: int = Field(ge=0)
    is_active: bool = True


class ServiceRead(ServicePayload):
    id: int
    user_id: str | None = None
