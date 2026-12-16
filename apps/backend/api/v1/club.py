from datetime import datetime, timedelta, timezone
from random import choice, randint

from fastapi import APIRouter, HTTPException
from sqlalchemy import select, text

from apps.backend.schemas.club import CheckinRead
from database.models import ClubCheckinModel, GameModel

from .deps import CurrentUserId, Database, RecordId

router = APIRouter(prefix="/club/monitor", tags=["club"])
SEATS = (
    ("A-01", "Зона A", "Антон"),
    ("A-03", "Зона A", "Лера"),
    ("B-02", "Зона B", "Даниил"),
    ("C-04", "Зона C", "Алина"),
    ("VIP-01", "VIP-зона", "Роман"),
    ("VIP-02", "VIP-зона", "Максим"),
)


async def seed_if_empty(db: Database):
    # Повторная проверка под блокировкой защищает от одновременного первого опроса.
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtext('gamezone.club.seed'))"))
    if await db.scalar(select(ClubCheckinModel.id).limit(1)) is not None:
        return
    games = (await db.execute(select(GameModel.id, GameModel.title))).all() or [(None, "Без игры")]
    now = datetime.now(timezone.utc)
    for seat, room, name in SEATS:
        game_id, title = choice(games)
        db.add(ClubCheckinModel(
            seat_code=seat, room=room, guest_name=name, game_id=game_id, game_title=title,
            started_at=now - timedelta(minutes=randint(5, 180)),
        ))
    await db.flush()


def snapshot(row: ClubCheckinModel) -> CheckinRead:
    elapsed = (row.left_at or datetime.now(timezone.utc)) - row.started_at
    return CheckinRead(
        id=row.id, seat_code=row.seat_code, room=row.room, guest_name=row.guest_name,
        game_title=row.game_title, started_at=row.started_at, is_present=row.is_present,
        left_at=row.left_at, elapsed_minutes=max(0, int(elapsed.total_seconds() // 60)),
    )


@router.get("")
async def monitor(user_id: CurrentUserId, db: Database) -> list[CheckinRead]:
    query = select(ClubCheckinModel).order_by(ClubCheckinModel.seat_code)
    rows = (await db.scalars(query)).all()
    if not rows:
        await seed_if_empty(db)
        rows = (await db.scalars(query)).all()
        await db.commit()
    return [snapshot(row) for row in rows]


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
