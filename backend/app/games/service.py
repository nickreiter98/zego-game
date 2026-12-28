"""Games, seats and storage. In memory for now: a restart loses all games."""
import random
import threading
import uuid

from ..bots import smart_bot
from ..cego import match as matches

HUMAN = 0
_games: dict[str, dict] = {}
_lock = threading.Lock()  # requests run in threads: check the version and move the game in one go
rng = random.Random()  # deals and bot moods; tests replace it with a seeded one


class NotFound(Exception):
    pass


class Stale(Exception):
    pass


def _run_bots(match):
    events = []
    while match["state"]["phase"] != "done" and match["state"]["to_move"] != HUMAN:
        action = smart_bot.choose(matches.view_for(match, match["state"]["to_move"]), rng)
        match, new = matches.apply(match, action)
        events += new
    return match, events


def _response(game_id, events):
    game = _games[game_id]
    return {"id": game_id, "version": game["version"], "events": events,
            "view": matches.view_for(game["match"], HUMAN)}


def _find(game_id, version=None):
    if game_id not in _games:
        raise NotFound("Spiel nicht gefunden")
    game = _games[game_id]
    if version is not None and version != game["version"]:
        raise Stale("Veralteter Stand")
    return game


def _commit(game_id, match, events):
    match, bot_events = _run_bots(match)
    game = _games[game_id]
    game.update(match=match, version=game["version"] + 1)
    return _response(game_id, events + bot_events)


def create():
    game_id = uuid.uuid4().hex
    match, events = _run_bots(matches.new_match(rng.getrandbits(64)))
    _games[game_id] = {"match": match, "version": 0}
    return _response(game_id, events)


def read(game_id):
    _find(game_id)
    return _response(game_id, [])


def act(game_id, version, action):
    """Raises NotFound, Stale or ValueError (illegal action)."""
    with _lock:
        match = _find(game_id, version)["match"]
        if match["state"]["to_move"] != HUMAN:
            raise ValueError("Du bist nicht am Zug")
        return _commit(game_id, *matches.apply(match, action))


def hint(game_id):
    """What a computer player would do in your place. Changes nothing; raises NotFound or ValueError."""
    with _lock:
        match = _find(game_id)["match"]
        if match["state"]["phase"] == "done" or match["state"]["to_move"] != HUMAN:
            raise ValueError("Du bist nicht am Zug")
        return {"action": smart_bot.choose(matches.view_for(match, HUMAN), random.Random(0))}


def next_round(game_id, version):
    """Raises NotFound, Stale or ValueError (round running or game over)."""
    with _lock:
        match = _find(game_id, version)["match"]
        return _commit(game_id, matches.next_round(match), [])
