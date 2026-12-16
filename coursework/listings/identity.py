async def get_auth_user(token: BearerToken, db: Annotated[AsyncSession, Depends(get_db)]) -> dict:
    user = await to_thread.run_sync(auth_user, token)
    # Профиль может ещё не существовать при первом бронировании или добавлении игры.
    if await db.scalar(select(UserModel.id).filter_by(user_id=user["id"])) is None:
        await db.execute(
            insert(UserModel).values(user_id=user["id"])
            .on_conflict_do_nothing(index_elements=[UserModel.user_id])
        )
        await db.commit()
    return user
