@router.post("/{id}/checkin")
async def checkin(id: RecordId, user_id: CurrentUserId, db: Database) -> CheckinRead:
    row = await db.get(ClubCheckinModel, id, with_for_update=True)
    if row is None:
        raise HTTPException(404, "Место не найдено")
    if row.left_at is not None:
        row.started_at = datetime.now(timezone.utc)
        row.left_at = None
    if not row.is_present:
        row.marked_by = user_id
    row.is_present = True
    await db.commit()
    return snapshot(row)


@router.post("/{id}/checkout")
async def checkout(id: RecordId, user_id: CurrentUserId, db: Database) -> CheckinRead:
    row = await db.get(ClubCheckinModel, id, with_for_update=True)
    if row is None:
        raise HTTPException(404, "Место не найдено")
    if row.is_present:
        row.left_at = datetime.now(timezone.utc)
        row.marked_by = user_id
        row.is_present = False
    elif row.left_at is None:
        raise HTTPException(409, "Сначала отметьте приход")
    await db.commit()
    return snapshot(row)
