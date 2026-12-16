from typing import Any

from fastapi import HTTPException, UploadFile

from apps.backend.schemas.game import GamePayload, GameRead
from database.models import GameModel

from .crud import build_crud_router
from .deps import CurrentUserId, Database, RecordId
from .images import UPLOADS, read_image, remove_image, save_image

COVERS = UPLOADS / "games"


def _serialize(row: GameModel) -> dict[str, Any]:
    return GameRead.model_validate(row).model_dump(mode="json")


router = build_crud_router(
    model=GameModel,
    payload_model=GamePayload,
    path="games",
    label="games",
    serialize=_serialize,
    after_delete=lambda game: remove_image(COVERS, game.cover_url),
)


@router.post("/games/{item_id}/cover")
async def upload_cover(item_id: RecordId, file: UploadFile, user_id: CurrentUserId, db: Database) -> GameRead:
    encoded = await read_image(file)
    game = await db.get(GameModel, item_id, with_for_update=True)
    if game is None or game.user_id != user_id:
        raise HTTPException(404, "Игра не найдена или принадлежит другому пользователю")
    await save_image(db, COVERS, encoded, game, "cover_url")
    return GameRead.model_validate(game)
