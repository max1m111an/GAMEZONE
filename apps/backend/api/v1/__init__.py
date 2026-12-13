from fastapi import APIRouter

from .game_services import router as game_services_router
from .games import router as games_router
from .services import router as services_router
from .user import router as user_router

# Версионированный API: /api/v1/...
api_router = APIRouter(prefix="/api/v1")
api_router.include_router(user_router)
api_router.include_router(games_router)
api_router.include_router(services_router)
api_router.include_router(game_services_router)

# Тот же CRUD без /v1 — именно так его вызывает фронтенд
# (apps/frontend/src/App.jsx: API_BASE = "/api").
frontend_router = APIRouter(prefix="/api")
frontend_router.include_router(games_router)
frontend_router.include_router(services_router)
frontend_router.include_router(game_services_router)

__all__ = ["api_router", "frontend_router"]
