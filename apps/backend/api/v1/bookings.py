from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from apps.backend.schemas.booking import BookingCreate, BookingRead
from database.models import GameModel, GameServiceModel, ServiceModel

from .deps import CurrentUserId, Database, RecordId

router = APIRouter(prefix="/bookings", tags=["bookings"])


def my_bookings(user_id: str):
    return (
        select(
            GameServiceModel.id, GameServiceModel.game_id, GameServiceModel.service_id,
            GameServiceModel.session_date, GameServiceModel.session_time, GameServiceModel.room,
            GameServiceModel.status, GameServiceModel.created_at,
            GameModel.title.label("game_title"), ServiceModel.title.label("service_title"),
        )
        .join(GameModel)
        .join(ServiceModel)
        .where(GameServiceModel.user_id == user_id, GameServiceModel.session_date.is_not(None))
    )


@router.get("/my", response_model=list[BookingRead])
async def list_bookings(user_id: CurrentUserId, db: Database):
    rows = await db.execute(my_bookings(user_id).order_by(GameServiceModel.id.desc()))
    return rows.mappings().all()


@router.post("", status_code=201, response_model=BookingRead)
async def create_booking(payload: BookingCreate, user_id: CurrentUserId, db: Database):
    for model, item_id, message in (
        (GameModel, payload.game_id, "Игра не найдена"),
        (ServiceModel, payload.service_id, "Услуга не найдена"),
    ):
        if await db.get(model, item_id, with_for_update={"read": True, "key_share": True}) is None:
            raise HTTPException(404, message)
    booking = GameServiceModel(user_id=user_id, **payload.model_dump())
    db.add(booking)
    await db.flush()
    result = await db.execute(my_bookings(user_id).where(GameServiceModel.id == booking.id))
    await db.commit()
    return result.mappings().one()


@router.patch("/{id}/cancel", response_model=BookingRead)
async def cancel_booking(id: RecordId, user_id: CurrentUserId, db: Database):
    booking = await db.scalar(
        select(GameServiceModel).filter_by(id=id, user_id=user_id)
        .where(GameServiceModel.session_date.is_not(None)).with_for_update()
    )
    if booking is None:
        raise HTTPException(404, "Запись не найдена")
    booking.status = "cancelled"
    result = await db.execute(my_bookings(user_id).where(GameServiceModel.id == id))
    await db.commit()
    return result.mappings().one()
