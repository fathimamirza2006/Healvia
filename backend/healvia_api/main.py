import logging
import os
from pathlib import Path
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware
from dotenv import load_dotenv
from sqlalchemy import Engine, text
from sqlalchemy.exc import SQLAlchemyError

from .auth import router as auth_router, seed_configured_admin
from .database import build_engine, build_session_factory, configured_database_url
from .healthcare import router as healthcare_router
from .integrations import router as integrations_router
from .triage_api import router as triage_router

logger = logging.getLogger(__name__)
load_dotenv()


def create_app(database_url: str | None = None) -> FastAPI:
    resolved_url = database_url if database_url is not None else configured_database_url()
    engine: Engine | None = build_engine(resolved_url) if resolved_url else None
    production = os.getenv("APP_ENV", "development").strip().lower() == "production"
    secret_key = os.getenv("SECRET_KEY") or os.getenv("FLASK_SECRET_KEY")
    if production and not secret_key:
        raise RuntimeError("Set the SECRET_KEY environment variable before running in production.")
    secret_key = secret_key or "healvia-dev-secret"

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        if engine is not None and database_url is None:
            seed_configured_admin(application.state.session_factory)
        yield
        if engine is not None:
            engine.dispose()

    application = FastAPI(
        title="Healvia API",
        version="0.1.0",
        description="FastAPI migration target for the Healvia rural healthcare platform.",
        lifespan=lifespan,
    )
    application.mount(
        "/static",
        StaticFiles(directory=Path(__file__).resolve().parents[2] / "static"),
        name="static",
    )
    application.state.engine = engine
    application.state.session_factory = (
        build_session_factory(engine) if engine is not None else None
    )
    application.include_router(auth_router)
    application.include_router(healthcare_router)
    application.include_router(integrations_router)
    application.include_router(triage_router)

    origins = [
        item.strip()
        for item in os.getenv(
            "HEALVIA_API_CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        ).split(",")
        if item.strip()
    ]
    application.add_middleware(
        SessionMiddleware,
        secret_key=secret_key,
        session_cookie="healvia_session",
        max_age=7 * 24 * 60 * 60,
        same_site="lax",
        https_only=production,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @application.get("/healthz", tags=["operations"])
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    @application.get("/readyz", tags=["operations"])
    def readiness_check() -> dict[str, str]:
        if engine is None:
            raise HTTPException(
                status_code=503,
                detail="Database is not configured. Set HEALVIA_DATABASE_URL.",
            )
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError as error:
            logger.exception("Healvia PostgreSQL readiness check failed")
            raise HTTPException(
                status_code=503,
                detail="Database is unavailable.",
            ) from error
        return {"status": "ready"}

    return application


app = create_app()
