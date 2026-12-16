from datetime import datetime
import asyncio
import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from database.db_engine import DB_HOST, DB_NAME, DB_PASS, DB_PORT, DB_USER

from .deps import CurrentUserId

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dump")
async def export_dump(_: CurrentUserId) -> Response:
    command = [
        "pg_dump",
        "-h",
        str(DB_HOST),
        "-p",
        str(DB_PORT),
        "-U",
        str(DB_USER),
        "-d",
        str(DB_NAME),
        "--encoding=UTF8",
        "--no-owner",
        "--no-privileges",
        "--clean",
        "--if-exists",
    ]
    env = os.environ.copy()
    env["PGPASSWORD"] = str(DB_PASS or "")

    try:
        process = await asyncio.create_subprocess_exec(
            *command,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            env=env,
        )
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=500,
            detail="pg_dump не найден. Установите postgresql-client или используйте Docker-образ backend.",
        ) from exc

    stdout, stderr = await process.communicate()
    if process.returncode != 0:
        message = stderr.decode("utf-8", errors="replace").strip() or "pg_dump завершился с ошибкой"
        raise HTTPException(status_code=500, detail=f"Не удалось сформировать дамп: {message}")

    filename = f"gamezone-{datetime.now().strftime('%Y-%m-%d')}.sql"
    return Response(
        content=stdout,
        media_type="application/sql; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
