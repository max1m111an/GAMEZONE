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