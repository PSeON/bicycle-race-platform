"""The API application."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager, nullcontext

from fastapi import APIRouter, Depends, FastAPI

from app.data.database import open_sessions
from app.routes import (
    admin_changes,
    admin_races,
    admin_results,
    admin_session,
    admin_shared,
    admin_simulation,
    admin_users,
    public,
)
from app.routes.dependencies import check_origin, forbid_caching
from app.routes.errors import ErrorAnswer, add_error_handlers
from app.settings import Settings, read_settings
from app.simulation_loop import run_simulations


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or read_settings()

    @asynccontextmanager
    async def run_with_database(app: FastAPI) -> AsyncGenerator[None]:
        with open_sessions(settings.database_url) as sessions:
            app.state.sessions = sessions
            with run_simulations(sessions) if settings.is_demo else nullcontext():
                yield

    app = FastAPI(
        title="Bicycle Race Platform",
        lifespan=run_with_database,
        responses={"4XX": {"model": ErrorAnswer}},
    )
    add_error_handlers(app)

    admin = APIRouter(
        prefix="/api/admin",
        dependencies=[Depends(check_origin), Depends(forbid_caching)],
    )
    for module in (
        admin_session,
        admin_races,
        admin_shared,
        admin_results,
        admin_simulation,
        admin_changes,
        admin_users,
    ):
        admin.include_router(module.router)
    app.include_router(admin)
    app.include_router(public.router)

    @app.get("/health", include_in_schema=False)
    def get_health() -> dict[str, str]:
        """Answer Docker's health check. The gateway does not expose this address."""
        return {"status": "ok"}

    return app
