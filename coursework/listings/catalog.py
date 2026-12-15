    @router.put(f"/{path}/{{item_id}}")
    async def update_item(
        item_id: int,
        payload: payload_model,  # type: ignore[valid-type]
        db: Annotated[AsyncSession, Depends(get_db)],
        user_id: Annotated[str, Depends(get_current_user_id)],
    ):
        row = await fetch_one(db, item_id, owner=user_id)
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{label}: запись с id={item_id} не найдена или принадлежит другому пользователю",
            )

        for field, value in payload.model_dump().items():
            setattr(row, field, value)
        await commit(db)

        updated = await fetch_one(db, item_id)
        return serialize(updated)