"""Games, seats and storage. In memory for now: a restart loses all games."""
import uuid

from .. import cego
from ..bots import random_bot

HUMAN = 0
_games: dict[str, dict] = {}


class NotFound(Exception):
    pass


class Stale(Exception):
    pass


def _run_bots(state):
    events = []
    while state["phase"] != "done" and state["to_move"] != HUMAN:
        action = random_bot.choose(cego.view_for(state, state["to_move"]))
        state, new = cego.apply(state, action)
        events += new
    return state, events


def _response(game_id, events):
    game = _games[game_id]
    return {"id": game_id, "version": game["version"], "events": events,
            "view": cego.view_for(game["state"], HUMAN)}


def _find(game_id):
    if game_id not in _games:
        raise NotFound("Spiel nicht gefunden")
    return _games[game_id]


def create():
    game_id = uuid.uuid4().hex
    state, events = _run_bots(cego.new_game())
    _games[game_id] = {"state": state, "version": 0}
    return _response(game_id, events)


def read(game_id):
    _find(game_id)
    return _response(game_id, [])


def act(game_id, version, action):
    """Raises NotFound, Stale or ValueError (illegal action)."""
    game = _find(game_id)
    if version != game["version"]:
        raise Stale("Veralteter Stand")
    if game["state"]["to_move"] != HUMAN:
        raise ValueError("Du bist nicht am Zug")
    state, events = cego.apply(game["state"], action)
    state, bot_events = _run_bots(state)
    game.update(state=state, version=game["version"] + 1)
    return _response(game_id, events + bot_events)
