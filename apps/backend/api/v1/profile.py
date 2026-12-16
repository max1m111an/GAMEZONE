from anyio import to_thread
from fastapi import APIRouter, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from apps.backend.schemas.profile import AvatarRead, ProfileRead, ProfileUpdate
from database.models import ProfileModel

from .deps import AuthUser, BearerToken, CurrentUserId, Database, auth_user, superuser_email
from .images import AVATARS, read_image, save_image

router = APIRouter(prefix="/profile", tags=["profile"])
FIELDS = {"full_name": ("full_name", 100), "phone": ("contact_phone", 32)}


async def get_or_create(db: Database, user_id: str) -> ProfileModel:
    query = select(ProfileModel).filter_by(user_id=user_id).with_for_update()
    profile = await db.scalar(query)
    if profile is None:
        await db.execute(insert(ProfileModel).values(user_id=user_id).on_conflict_do_nothing())
        profile = (await db.scalars(query)).one()
    return profile


async def sync_profile(db: Database, user: dict, token: str, changes: dict):
    profile = await get_or_create(db, user["id"])
    metadata = user.get("user_metadata") or {}
    patch = {}
    for field, (key, _) in FIELDS.items():
        local = getattr(profile, field)
        if field in changes:
            patch[key] = changes[field] or ""
        elif key not in metadata and local:
            # Перенос старых локальных данных при первом открытии профиля.
            patch[key] = local

    if patch:
        user = await to_thread.run_sync(auth_user, token, patch)
        if user["id"] != profile.user_id:
            raise HTTPException(409, "Сменился аккаунт")
        metadata = user.get("user_metadata") or {}

    profile.email = user.get("email")
    for field, (key, limit) in FIELDS.items():
        value = metadata.get(key)
        if isinstance(value, str):
            setattr(profile, field, value.strip()[:limit])
    await db.flush()
    await db.refresh(profile)
    await db.commit()
    return profile


@router.get("")
async def read_profile(user: AuthUser, token: BearerToken, db: Database):
    profile = await sync_profile(db, user, token, {})
    data = ProfileRead.model_validate(profile).model_dump(mode="json")
    data["is_superuser"] = bool(profile.email and profile.email.strip().lower() == superuser_email())
    return data


@router.put("")
async def update_profile(payload: ProfileUpdate, user: AuthUser, token: BearerToken, db: Database):
    profile = await sync_profile(db, user, token, payload.model_dump(exclude_unset=True))
    data = ProfileRead.model_validate(profile).model_dump(mode="json")
    data["is_superuser"] = bool(profile.email and profile.email.strip().lower() == superuser_email())
    return data


@router.post("/avatar")
async def upload_avatar(file: UploadFile, user_id: CurrentUserId, db: Database) -> AvatarRead:
    encoded = await read_image(file)
    profile = await get_or_create(db, user_id)
    await save_image(db, AVATARS, encoded, profile, "avatar_url")
    return AvatarRead(avatar_url=profile.avatar_url)
