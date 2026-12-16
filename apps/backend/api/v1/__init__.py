from fastapi import APIRouter

from .admin import router as admin_router
from .bookings import router as bookings_router
from .chat import router as chat_router
from .club import router as club_router
from .favorites import router as favorites_router
from .game_services import router as game_services_router
from .games import router as games_router
from .profile import router as profile_router
from .services import router as services_router
from .user import router as user_router

shared_router = APIRouter()
for router in (
    games_router, services_router, game_services_router,
    profile_router, favorites_router, bookings_router, club_router, chat_router, admin_router,
):
    shared_router.include_router(router)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(user_router)
api_router.include_router(shared_router)

frontend_router = APIRouter(prefix="/api")
frontend_router.include_router(shared_router)

__all__ = ["api_router", "frontend_router"]
