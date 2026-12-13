from typing import Any

from apps.backend.schemas.game import GamePayload, GameRead
from database.models import GameModel

from .crud import build_crud_router


def _serialize(row: GameModel) -> dict[str, Any]:
    return GameRead.model_validate(row).model_dump(mode="json")


router = build_crud_router(
    model=GameModel,
    payload_model=GamePayload,
    path="games",
    label="games",
    serialize=_serialize,
)
