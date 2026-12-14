from typing import Any

from sqlalchemy.orm import selectinload

from apps.backend.schemas.game_service import GameServicePayload
from database.models import GameServiceModel

from .crud import build_crud_router


def _serialize(row: GameServiceModel) -> dict[str, Any]:
    return {
        "id": row.id,
        "user_id": row.user_id,
        "game_id": row.game_id,
        "game_title": row.game.title if row.game else None,
        "service_id": row.service_id,
        "service_title": row.service.title if row.service else None,
        "session_time": row.session_time.strftime("%H:%M:%S"),
        "room": row.room,
    }


router = build_crud_router(
    model=GameServiceModel,
    payload_model=GameServicePayload,
    path="game-services",
    label="game-services",
    serialize=_serialize,
    # Датированные записи доступны только владельцу через /bookings.
    row_filter=GameServiceModel.session_date.is_(None),
    # Аналог вложенного select games(title), services(title) в server.js.
    load_options=(
        selectinload(GameServiceModel.game),
        selectinload(GameServiceModel.service),
    ),
)
