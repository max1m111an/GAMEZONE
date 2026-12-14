from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from apps.backend.schemas.favorite import FavoriteCreate, FavoriteRead
from database.models import FavoriteModel, GameModel

from .deps import CurrentUserId, Database, RecordId

router = APIRouter(prefix="/favorites", tags=["favorites"])


@router.get("")
async def favorites(user_id: CurrentUserId, db: Database) -> list[FavoriteRead]:
    rows = await db.execute(
        select(FavoriteModel, GameModel)
        .join(GameModel)
        .where(FavoriteModel.user_id == user_id)
        .order_by(FavoriteModel.id)
    )
    return [
        FavoriteRead(game_id=game.id, created_at=favorite.created_at, game=game)
        for favorite, game in rows
    ]


@router.post("")
async def add_favorite(payload: FavoriteCreate, user_id: CurrentUserId, db: Database) -> FavoriteRead:
    game = await db.get(GameModel, payload.game_id, with_for_update={"read": True, "key_share": True})
    if game is None:
        raise HTTPException(404, "Игра не найдена")

    statement = insert(FavoriteModel).values(user_id=user_id, game_id=game.id)
    created_at = await db.scalar(
        statement.on_conflict_do_update(
            index_elements=[FavoriteModel.user_id, FavoriteModel.game_id],
            set_={"game_id": statement.excluded.game_id},
        ).returning(FavoriteModel.created_at)
    )
    result = FavoriteRead(game_id=game.id, created_at=created_at, game=game)
    await db.commit()
    return result


@router.delete("/{game_id}", status_code=204)
async def remove_favorite(game_id: RecordId, user_id: CurrentUserId, db: Database):
    await db.execute(delete(FavoriteModel).filter_by(user_id=user_id, game_id=game_id))
    await db.commit()
