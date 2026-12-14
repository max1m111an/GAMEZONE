from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from apps.backend.api.v1 import api_router, frontend_router
from apps.backend.api.v1.profile import AVATARS, UPLOADS
from database import init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        await init_db()
    except Exception as exc:
        print(f"Error initializing the database: {exc}")
    yield


app = FastAPI(title="GameZone API", lifespan=lifespan)

# Фронтенд обращается к /api через прокси Vite/nginx, но CORS не мешает и
# прямому обращению к бэкенду на :8080.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(frontend_router)
AVATARS.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    # Клиент API читает текст ошибки из поля `error`.
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": exc.detail},
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    location = ".".join(
        str(part) for part in first.get("loc", ()) if part not in {"body", "path", "query"}
    )
    message = first.get("msg", "Некорректные данные")
    return JSONResponse(
        status_code=422,
        content={
            "error": f"Некорректное поле «{location}»: {message}"
            if location
            else message
        },
    )


@app.get("/hello")
async def hello():
    return {
        "status": 200,
        "message": "Hello, World!",
    }
