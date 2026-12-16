    @router.put(f"/{path}/{{item_id}}")
    async def update_item(
        item_id: int,
        payload: payload_model,  # type: ignore[valid-type]
        db: Annotated[AsyncSession, Depends(get_db)],
        actor: Annotated[Actor, Depends(get_actor)],
    ):
        row = await fetch_one(db, item_id, owner=actor.id, privileged=actor.is_superuser)
        if row is None:
            raise not_found_error(f"{label}: запись с id={item_id}", actor)

        for field, value in payload.model_dump().items():
            setattr(row, field, value)
        await commit(db)

        updated = await fetch_one(db, item_id)
        return serialize(updated)
