from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    full_name: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=32)


class ProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: str
    full_name: str | None
    phone: str | None
    email: str | None
    avatar_url: str | None
    is_superuser: bool = False
    created_at: datetime
    updated_at: datetime


class AvatarRead(BaseModel):
    avatar_url: str
