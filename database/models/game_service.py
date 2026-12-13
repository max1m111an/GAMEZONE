from datetime import time

from sqlalchemy import ForeignKey, String, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, int_pk
from .game import GameModel
from .service import ServiceModel


class GameServiceModel(Base):
    """Связка «игра — услуга» с временем и зоной (таблица game_services)."""

    __tablename__ = "game_services"

    id: Mapped[int_pk]
    user_id: Mapped[str | None] = mapped_column(String(36), index=True, default=None)
    game_id: Mapped[int] = mapped_column(
        ForeignKey("games.id", ondelete="RESTRICT"), index=True
    )
    service_id: Mapped[int] = mapped_column(
        ForeignKey("services.id", ondelete="RESTRICT"), index=True
    )
    session_time: Mapped[time] = mapped_column(Time)
    room: Mapped[str] = mapped_column(String(100))

    # Нужны, чтобы в ответе API отдавать game_title/service_title (аналог JOIN
    # из lab7/server.js).
    game: Mapped[GameModel] = relationship()
    service: Mapped[ServiceModel] = relationship()

    def __repr__(self) -> str:
        return f"<GameServiceModel id={self.id} game_id={self.game_id} service_id={self.service_id}>"
