import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles

from . import cego
from .accounts.mailer import make_mailer
from .accounts.service import Accounts
from .accounts.settings import Settings
from .api import accounts, tables
from .api.routes import router
from .db import Database
from .tables.service import Tables


@asynccontextmanager
async def _clock(app):
    """Moves the tables on: turn limits, players who are away."""
    async def run():
        while True:
            await asyncio.sleep(0.5)
            try:
                await run_in_threadpool(app.state.tables.tick)
            except Exception:
                logging.getLogger("uvicorn.error").exception("tick failed")

    task = asyncio.create_task(run())
    yield
    task.cancel()


def create_app(dist: Path = cego.ROOT / "frontend/dist", settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    database = Database(settings.db)
    app = FastAPI(lifespan=_clock)
    app.state.settings = settings
    app.state.accounts = Accounts(database, make_mailer(settings.mailer, settings.mail_from), settings.base_url)
    app.state.tables = Tables(database)
    app.state.stream_seconds = 300
    app.include_router(router)
    app.include_router(accounts.router)
    app.include_router(tables.router)
    app.include_router(tables.records_router)
    app.mount("/cards", StaticFiles(directory=cego.ROOT / "assets/pixel_cards"), name="cards")
    if dist.is_dir():  # built frontend; in development Vite serves it
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
    return app


app = create_app()
