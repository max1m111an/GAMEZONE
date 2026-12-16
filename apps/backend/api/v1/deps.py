"""Проверка пользователя Supabase по Bearer-токену.

Фронтенд отправляет токен сессии в заголовке Authorization.
Бэкенд проверяет его запросом к Supabase Auth API.
"""

import json
from dataclasses import dataclass
from os import getenv
from typing import Annotated
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from anyio import to_thread
from dotenv import load_dotenv
from fastapi import Depends, Header, HTTPException, Path
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from database.models import UserModel

load_dotenv()


@dataclass(frozen=True)
class Actor:
    id: str
    email: str | None
    is_superuser: bool


def auth_user(token: str, metadata: dict | None = None) -> dict:
    """Получает профиль Supabase Auth или обновляет его метаданные."""

    url = getenv("SUPABASE_URL", "").strip().rstrip("/")
    key = getenv("SUPABASE_KEY", "").strip()
    if not url or not key:
        raise HTTPException(
            status_code=503,
            detail="Сервер не настроен: укажите SUPABASE_URL и SUPABASE_KEY в .env",
        )

    request = Request(
        f"{url}/auth/v1/user",
        method="PUT" if metadata is not None else "GET",
        data=json.dumps({"data": metadata}).encode() if metadata is not None else None,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
            "apikey": key,
            "Accept": "application/json",
        },
    )

    try:
        with urlopen(request, timeout=10) as response:
            payload = json.load(response)
    except HTTPError as exc:
        exc.close()
        if exc.code in (401, 403):
            raise HTTPException(
                status_code=401,
                detail="Требуется вход: токен недействителен или истёк",
            ) from exc
        if exc.code == 429:
            raise HTTPException(
                status_code=503,
                detail="Supabase временно ограничил запросы, попробуйте позже",
            ) from exc
        raise HTTPException(
            status_code=503,
            detail=f"Supabase вернул ошибку {exc.code}",
        ) from exc
    except (URLError, TimeoutError, OSError) as exc:
        raise HTTPException(
            status_code=503,
            detail="Supabase недоступен: проверьте SUPABASE_URL и подключение к сети",
        ) from exc

    user_id = payload.get("id") if isinstance(payload, dict) else None
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(status_code=401, detail="Требуется вход")
    return payload


async def get_token(
    authorization: Annotated[str | None, Header()] = None,
) -> str:
    """Извлекает Bearer-токен из заголовка."""

    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Требуется вход: отсутствует заголовок Authorization",
        )

    scheme, _, token = authorization.partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(
            status_code=401,
            detail="Требуется вход: ожидается заголовок вида 'Bearer <token>'",
        )

    return token


BearerToken = Annotated[str, Depends(get_token)]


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


AuthUser = Annotated[dict, Depends(get_auth_user)]


def superuser_email() -> str | None:
    email = getenv("SUPERUSER", "").strip().lower()
    return email or None


async def get_current_user_id(user: AuthUser) -> str:
    return user["id"]


async def get_actor(user: AuthUser) -> Actor:
    email = user.get("email")
    normalized = email.strip().lower() if isinstance(email, str) and email.strip() else None
    return Actor(
        id=user["id"],
        email=normalized,
        is_superuser=normalized is not None and normalized == superuser_email(),
    )


CurrentUserId = Annotated[str, Depends(get_current_user_id)]
CurrentActor = Annotated[Actor, Depends(get_actor)]
Database = Annotated[AsyncSession, Depends(get_db)]
RecordId = Annotated[int, Path(gt=0, le=2147483647)]
