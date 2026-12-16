from decimal import Decimal

from sqlalchemy import ForeignKey, Boolean, CheckConstraint, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, int_pk


class GameModel(Base):
    """Игра из каталога GameZone (таблица games)."""

    __tablename__ = "games"
    __table_args__ = (
        CheckConstraint("price >= 0", name="ck_games_price_non_negative"),
        CheckConstraint("rating >= 0 AND rating <= 5", name="ck_games_rating_range"),
    )

    id: Mapped[int_pk]
    # id пользователя Supabase, создавшего запись (NULL — запись только для чтения,
    # как старые строки в lab7/itog.sql).
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.user_id", ondelete="SET NULL"), index=True, default=None)
    title: Mapped[str] = mapped_column(String(100), unique=True)
    cover_url: Mapped[str | None] = mapped_column(String(500))
    genre: Mapped[str] = mapped_column(String(30))
    price: Mapped[int] = mapped_column(Integer)
    rating: Mapped[Decimal] = mapped_column(Numeric(3, 1))
    match_format: Mapped[str] = mapped_column(String(20))
    is_hot: Mapped[bool] = mapped_column(Boolean, default=False)

    def __repr__(self) -> str:
        return f"<GameModel id={self.id} title={self.title!r}>"
