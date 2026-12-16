from datetime import date, datetime, time

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Time, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, int_pk
from .game import GameModel
from .service import ServiceModel


class GameServiceModel(Base):
    """Связка игры и услуги или пользовательская запись на конкретную дату."""

    __tablename__ = "game_services"
    __table_args__ = (
        CheckConstraint("status IN ('active', 'cancelled')", name="ck_game_services_status"),
    )

    id: Mapped[int_pk]
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.user_id", ondelete="RESTRICT"), index=True, default=None)
    game_id: Mapped[int] = mapped_column(
        ForeignKey("games.id", ondelete="RESTRICT"), index=True
    )
    service_id: Mapped[int] = mapped_column(
        ForeignKey("services.id", ondelete="RESTRICT"), index=True
    )
    session_date: Mapped[date | None]
    session_time: Mapped[time] = mapped_column(Time)
    room: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(16), server_default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Нужны, чтобы в ответе API отдавать game_title/service_title (аналог JOIN
    # из lab7/server.js).
    game: Mapped[GameModel] = relationship()
    service: Mapped[ServiceModel] = relationship()

    def __repr__(self) -> str:
        return f"<GameServiceModel id={self.id} game_id={self.game_id} service_id={self.service_id}>"
