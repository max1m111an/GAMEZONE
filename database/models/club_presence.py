from datetime import datetime

from sqlalchemy import ForeignKey, CheckConstraint, DateTime, String, false, func
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, int_pk


class ClubCheckinModel(Base):
    __tablename__ = "club_checkins"
    __table_args__ = (
        CheckConstraint("source IN ('generated', 'manual')", name="ck_club_checkins_source"),
    )

    id: Mapped[int_pk]
    seat_code: Mapped[str] = mapped_column(String(32), index=True)
    room: Mapped[str] = mapped_column(String(100))
    guest_name: Mapped[str] = mapped_column(String(100))
    game_id: Mapped[int | None] = mapped_column(ForeignKey("games.id", ondelete="SET NULL"), index=True)
    # Название сохраняется и при удалении игры из каталога.
    game_title: Mapped[str] = mapped_column(String(100))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    left_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_present: Mapped[bool] = mapped_column(server_default=false())
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.user_id", ondelete="SET NULL"), index=True)
    marked_by: Mapped[str | None] = mapped_column(ForeignKey("users.user_id", ondelete="SET NULL"))
    source: Mapped[str] = mapped_column(String(16), server_default="generated")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
