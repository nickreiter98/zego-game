from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from . import cego
from .accounts.mailer import make_mailer
from .accounts.service import Accounts
from .accounts.settings import Settings
from .api import accounts
from .api.routes import router
from .db import Database


def create_app(dist: Path = cego.ROOT / "frontend/dist", settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    app = FastAPI()
    app.state.settings = settings
    app.state.accounts = Accounts(Database(settings.db), make_mailer(settings.mailer, settings.mail_from),
                                  settings.base_url)
    app.include_router(router)
    app.include_router(accounts.router)
    app.mount("/cards", StaticFiles(directory=cego.ROOT / "assets/pixel_cards"), name="cards")
    if dist.is_dir():  # built frontend; in development Vite serves it
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
    return app


app = create_app()
