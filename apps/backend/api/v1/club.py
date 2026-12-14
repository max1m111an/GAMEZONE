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
    titles = (await db.scalars(select(GameModel.title))).all() or ["Dota 2", "CS2", "Minecraft"]
    now = datetime.now(timezone.utc)
    for seat, room, name in SEATS:
        db.add(ClubCheckinModel(
            seat_code=seat, room=room, guest_name=name, game_title=choice(titles),
            started_at=now - timedelta(minutes=randint(5, 180)),
        ))
    await db.flush()


def snapshot(row: ClubCheckinModel) -> CheckinRead:
    elapsed = datetime.now(timezone.utc) - row.started_at
    return CheckinRead(
        id=row.id, seat_code=row.seat_code, room=row.room, guest_name=row.guest_name,
        game_title=row.game_title, started_at=row.started_at, is_present=row.is_present,
        elapsed_minutes=max(0, int(elapsed.total_seconds() // 60)),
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
    row = await db.get(ClubCheckinModel, id)
    if row is None:
        raise HTTPException(404, "Место не найдено")
    row.is_present = True
    await db.commit()
    return snapshot(row)
