"""Универсальный CRUD-роутер поверх SQLAlchemy.

Повторяет поведение lab7/server.js:
* чтение (GET) доступно без авторизации;
* создание/изменение/удаление требуют Supabase-токен;
* POST записывает user_id из токена;
* PUT/DELETE трогают только записи текущего пользователя (старые строки с
  user_id = NULL остаются доступны только для чтения).
"""

from collections.abc import Callable, Sequence
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db

from .deps import Actor, get_actor, get_current_user_id


def _integrity_error(exc: IntegrityError) -> HTTPException:
    code = getattr(exc.orig, "sqlstate", None) or getattr(exc.orig, "pgcode", None)
    # Текст ошибки — запасной вариант для драйверов без sqlstate (например,
    # SQLite в тестах); сообщения asyncpg содержат те же ключевые слова.
    message = str(exc.orig).lower()
    if code == "23505" or "unique" in message or "duplicate" in message:
        return HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Запись с такими уникальными данными уже существует",
        )
    if code == "23503" or "foreign key" in message:
        return HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ссылка на несуществующую запись (проверьте game_id и service_id)",
        )
    if code == "23514" or "check constraint" in message:
        return HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Значение не проходит ограничение базы данных",
        )
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Не удалось сохранить запись",
    )


def build_crud_router(
    *,
    model: type[Any],
    payload_model: type[Any],
    path: str,
    label: str,
    serialize: Callable[[Any], dict[str, Any]],
    load_options: Sequence[Any] = (),
    row_filter: Any = None,
    after_delete: Callable[[Any], None] | None = None,
) -> APIRouter:
    """Создаёт CRUD-роутер для одной таблицы."""

    router = APIRouter(tags=[label])

    def base_statement():
        statement = select(model)
        if row_filter is not None:
            statement = statement.where(row_filter)
        if load_options:
            statement = statement.options(*load_options)
        return statement

    async def fetch_one(
        db: AsyncSession,
        item_id: int,
        *,
        owner: str | None = None,
        lock: bool = False,
        privileged: bool = False,
    ):
        statement = base_statement().where(model.id == item_id)
        if owner is not None and not privileged:
            statement = statement.where(model.user_id == owner)
        if lock:
            statement = statement.with_for_update(of=model)
        result = await db.execute(statement)
        return result.scalar_one_or_none()

    async def commit(db: AsyncSession) -> None:
        try:
            await db.commit()
        except IntegrityError as exc:
            await db.rollback()
            raise _integrity_error(exc) from exc

    @router.get(f"/{path}")
    async def list_items(
        db: Annotated[AsyncSession, Depends(get_db)],
    ):
        result = await db.execute(base_statement().order_by(model.id))
        return [serialize(row) for row in result.scalars().unique().all()]

    @router.get(f"/{path}/{{item_id}}")
    async def get_item(
        item_id: int,
        db: Annotated[AsyncSession, Depends(get_db)],
    ):
        row = await fetch_one(db, item_id)
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{label}: запись с id={item_id} не найдена",
            )
        return serialize(row)

    @router.post(f"/{path}", status_code=status.HTTP_201_CREATED)
    async def create_item(
        payload: payload_model,  # type: ignore[valid-type]
        db: Annotated[AsyncSession, Depends(get_db)],
        user_id: Annotated[str, Depends(get_current_user_id)],
    ):
        row = model(**payload.model_dump(), user_id=user_id)
        db.add(row)
        await commit(db)

        created = await fetch_one(db, row.id)
        return serialize(created)

    @router.put(f"/{path}/{{item_id}}")
    async def update_item(
        item_id: int,
        payload: payload_model,  # type: ignore[valid-type]
        db: Annotated[AsyncSession, Depends(get_db)],
        actor: Annotated[Actor, Depends(get_actor)],
    ):
        row = await fetch_one(db, item_id, owner=actor.id, privileged=actor.is_superuser)
        if row is None:
            detail = (
                f"{label}: ?????? ? id={item_id} ?? ???????"
                if actor.is_superuser
                else f"{label}: ?????? ? id={item_id} ?? ??????? ??? ??????????? ??????? ????????????"
            )
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)

        for field, value in payload.model_dump().items():
            setattr(row, field, value)
        await commit(db)

        updated = await fetch_one(db, item_id)
        return serialize(updated)

    @router.delete(f"/{path}/{{item_id}}")
    async def delete_item(
        item_id: int,
        db: Annotated[AsyncSession, Depends(get_db)],
        actor: Annotated[Actor, Depends(get_actor)],
    ):
        row = await fetch_one(db, item_id, owner=actor.id, privileged=actor.is_superuser, lock=True)
        if row is None:
            detail = (
                f"{label}: ?????? ? id={item_id} ?? ???????"
                if actor.is_superuser
                else f"{label}: ?????? ? id={item_id} ?? ??????? ??? ??????????? ??????? ????????????"
            )
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)

        deleted = serialize(row)
        await db.delete(row)
        await commit(db)
        if after_delete:
            after_delete(row)
        return deleted

    return router
