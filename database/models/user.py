from sqlalchemy import String, text
from sqlalchemy.orm import mapped_column, Mapped
from .base import Base, int_pk

class UserModel(Base):
    __tablename__ = "users"
    
    id: Mapped[int_pk]
    # Общий ключ с Supabase Auth. Локальным аккаунтам PostgreSQL выдаёт UUID.
    user_id: Mapped[str] = mapped_column(
        String(36), unique=True, server_default=text("gen_random_uuid()::text")
    )
    username: Mapped[str | None] = mapped_column(String(150), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True)
    password: Mapped[str | None] = mapped_column(String(255))