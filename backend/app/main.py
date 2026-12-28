from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from . import cego
from .api.routes import router

app = FastAPI()
app.include_router(router)
app.mount("/cards", StaticFiles(directory=cego.ROOT / "assets/pixel_cards"), name="cards")
