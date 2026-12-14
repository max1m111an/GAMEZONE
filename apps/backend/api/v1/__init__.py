from fastapi import APIRouter

from .game_services import router as game_services_router
from .games import router as games_router
from .services import router as services_router
from .user import router as user_router

catalog_router = APIRouter()
for router in (games_router, services_router, game_services_router):
    catalog_router.include_router(router)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(user_router)
api_router.include_router(catalog_router)

# Фронтенд использует те же маршруты каталога без префикса версии.
frontend_router = APIRouter(prefix="/api")
frontend_router.include_router(catalog_router)

__all__ = ["api_router", "frontend_router"]
