from datetime import datetime
import asyncio
import os
import shutil

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from database.db_engine import DB_HOST, DB_NAME, DB_PASS, DB_PORT, DB_USER

from .deps import CurrentUserId

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dump")
async def export_dump(_: CurrentUserId) -> Response:
    pg_dump = shutil.which("pg_dump") or "pg_dump"
    command = [
        pg_dump,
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
        stdout, stderr = await asyncio.wait_for(process.communicate(), timeout=120)
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=500,
            detail=(
                "pg_dump не найден. Пересоберите backend-образ "
                "(docker compose up --build -d fastapi) или установите postgresql-client."
            ),
        ) from exc
    except asyncio.TimeoutError as exc:
        if "process" in locals():
            process.kill()
            await process.communicate()
        raise HTTPException(status_code=500, detail="pg_dump не завершился вовремя.") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Не удалось запустить pg_dump: {exc}") from exc

    if process.returncode != 0:
        message = stderr.decode("utf-8", errors="replace").strip() or "pg_dump завершился с ошибкой"
        raise HTTPException(status_code=500, detail=f"Не удалось сформировать дамп: {message}")

    filename = f"gamezone-{datetime.now().strftime('%Y-%m-%d')}.sql"
    return Response(
        content=stdout,
        media_type="application/sql; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
