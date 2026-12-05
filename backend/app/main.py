"""FastAPI application entry point."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from backend.app.db import SEED_DIR, init_db, make_engine
from backend.app.routes import router


def create_app(db_path: str | Path | None = None) -> FastAPI:
    """Create and configure the FastAPI application."""
    engine = make_engine(db_path)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        init_db(engine)
        yield
        engine.dispose()

    application = FastAPI(
        title="Take Ownership API",
        version="1.0.0",
        lifespan=lifespan,
    )
    application.state.engine = engine

    application.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ],
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    images_dir = SEED_DIR / "images"
    if images_dir.is_dir():
        application.mount("/images", StaticFiles(directory=str(images_dir)), name="images")

    application.include_router(router)
    return application


app = create_app()
