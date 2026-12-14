import logging
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from anyio import to_thread
from fastapi import APIRouter, HTTPException, UploadFile
from PIL import Image, ImageOps
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from apps.backend.schemas.profile import AvatarRead, ProfileRead, ProfileUpdate
from database.models import ProfileModel

from .deps import CurrentUserId, Database

router = APIRouter(prefix="/profile", tags=["profile"])
UPLOADS = Path(__file__).resolve().parents[4] / "uploads"
AVATARS = UPLOADS / "avatars"
MAX_BYTES = 5 * 1024 * 1024
FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}


async def get_or_create(db: Database, user_id: str, *, lock: bool = False) -> ProfileModel:
    query = select(ProfileModel).filter_by(user_id=user_id)
    if lock:
        query = query.with_for_update()
    profile = await db.scalar(query)
    if profile is None:
        await db.execute(insert(ProfileModel).values(user_id=user_id).on_conflict_do_nothing())
        profile = (await db.scalars(query)).one()
    return profile


@router.get("", response_model=ProfileRead)
async def read_profile(user_id: CurrentUserId, db: Database):
    profile = await get_or_create(db, user_id)
    await db.commit()
    return profile


@router.put("", response_model=ProfileRead)
async def update_profile(payload: ProfileUpdate, user_id: CurrentUserId, db: Database):
    profile = await get_or_create(db, user_id, lock=True)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    await db.flush()
    await db.refresh(profile)
    await db.commit()
    return profile


def encode_avatar(data: bytes, image_format: str) -> bytes:
    try:
        with Image.open(BytesIO(data), formats=[image_format]) as image:
            if image.width * image.height > 20_000_000:
                raise HTTPException(413, "Разрешение фото превышает 20 мегапикселей")
            image.thumbnail((1024, 1024))
            avatar = ImageOps.exif_transpose(image)
            avatar.info.clear()
            output = BytesIO()
            avatar.save(output, "WEBP", quality=90)
            return output.getvalue()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(415, "Повреждённое изображение или неверный формат") from exc


@router.post("/avatar")
async def upload_avatar(file: UploadFile, user_id: CurrentUserId, db: Database) -> AvatarRead:
    image_format = FORMATS.get(file.content_type)
    if not image_format:
        raise HTTPException(415, "Выберите JPEG, PNG или WebP")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Максимальный размер фото — 5 МиБ")

    encoded = await to_thread.run_sync(encode_avatar, data, image_format)
    profile = await get_or_create(db, user_id, lock=True)
    previous = profile.avatar_url
    target = AVATARS / f"{uuid4().hex}.webp"
    profile.avatar_url = f"/uploads/avatars/{target.name}"
    try:
        await to_thread.run_sync(target.write_bytes, encoded)
        await db.commit()
    except Exception:
        target.unlink(missing_ok=True)
        raise

    if previous and previous.startswith("/uploads/avatars/"):
        old = AVATARS / Path(previous).name
        if old.suffix == ".webp" and len(old.stem) == 32:
            try:
                old.unlink(missing_ok=True)
            except OSError:
                logging.exception("Не удалось удалить старый аватар")
    return AvatarRead(avatar_url=profile.avatar_url)
