"""HTTP layer: request schema and error codes, no game logic."""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import cego
from ..games import service

router = APIRouter(prefix="/api")


class Action(BaseModel):
    version: int
    type: str
    card: int | None = None
    cards: list[int] | None = None
    shown: list[int] | None = None
    ulti: int | None = None


class Version(BaseModel):
    version: int


def _call(function, *args):
    try:
        return function(*args)
    except service.NotFound as error:
        raise HTTPException(404, str(error))
    except service.Stale as error:
        raise HTTPException(409, str(error))
    except ValueError as error:
        raise HTTPException(422, str(error))


@router.get("/cards")
def cards():
    return list(cego.CARDS.values())


@router.post("/games")
def create():
    return _call(service.create)


@router.get("/games/{game_id}")
def read(game_id: str):
    return _call(service.read, game_id)


@router.post("/games/{game_id}/actions")
def act(game_id: str, action: Action):
    return _call(service.act, game_id, action.version, action.model_dump(exclude={"version"}, exclude_none=True))


@router.post("/games/{game_id}/rounds")
def next_round(game_id: str, body: Version):
    return _call(service.next_round, game_id, body.version)
