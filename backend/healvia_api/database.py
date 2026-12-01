import os
from collections.abc import Generator

from fastapi import HTTPException, Request
from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker


def build_engine(database_url: str) -> Engine:
    if not database_url.strip():
        raise ValueError("HEALVIA_DATABASE_URL must not be empty.")
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    return create_engine(
        database_url,
        connect_args=connect_args,
        pool_pre_ping=True,
    )


def build_session_factory(engine: Engine) -> sessionmaker[Session]:
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db(request: Request) -> Generator[Session, None, None]:
    session_factory = request.app.state.session_factory
    if session_factory is None:
        raise HTTPException(
            status_code=503,
            detail="Database is not configured. Set HEALVIA_DATABASE_URL.",
        )
    with session_factory() as db:
        yield db


def configured_database_url() -> str | None:
    value = os.getenv("HEALVIA_DATABASE_URL", "").strip()
    return value or None
