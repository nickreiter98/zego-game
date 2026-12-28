from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from . import cego
from .api.routes import router


def create_app(dist: Path = cego.ROOT / "frontend/dist") -> FastAPI:
    app = FastAPI()
    app.include_router(router)
    app.mount("/cards", StaticFiles(directory=cego.ROOT / "assets/pixel_cards"), name="cards")
    if dist.is_dir():  # built frontend; in development Vite serves it
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
    return app


app = create_app()
