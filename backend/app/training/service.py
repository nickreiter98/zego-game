"""Running exercises: create, read, move. In memory, like the games."""
import threading
import uuid

from ..cego import game, views
from ..games.service import NotFound, Stale
from .exercises import EXERCISES, YOU

_running: dict[str, dict] = {}
_lock = threading.Lock()


def _find(exercise_id):
    if exercise_id not in _running:
        raise NotFound("Übung nicht gefunden")
    return _running[exercise_id]


def _done(entry):
    return entry["step"] == len(EXERCISES[entry["exercise"]]["steps"])


def _actions(state):
    """What may be tried. In a trick that is every card, so Resi can say why one is wrong."""
    if state["phase"] == "play":
        return [{"type": "karte", "card": c} for c in state["hands"][YOU]]
    return game.legal_actions(state)


def _response(exercise_id, events):
    entry = _running[exercise_id]
    exercise, done = EXERCISES[entry["exercise"]], _done(entry)
    steps = exercise["steps"]
    view = {**views.view_for(entry["state"], YOU), "round": 1, "totals": [0, 0, 0, 0], "history": [],
            "game_over": False, "legal_actions": [] if done else _actions(entry["state"])}
    if done:
        view["phase"] = "lesson_done"
        if view["result"]:
            view["totals"] = view["result"]["payments"]
    lesson = {"say": exercise["done"] if done else steps[entry["step"]]["say"],
              "step": min(entry["step"] + 1, len(steps)), "steps": len(steps), "done": done,
              "expected": None if done or not steps[entry["step"]].get("show") else steps[entry["step"]]["expected"][0]}
    return {"id": exercise_id, "version": entry["version"], "events": events, "view": view, "lesson": lesson}


def _others(state, moves):
    """The other seats play their stored cards until it is your turn again."""
    events = []
    while state["phase"] == "play" and state["to_move"] != YOU:
        played = 4 * len(state["tricks"]) + len(state["trick"])
        state, new = game.apply(state, {"type": "karte", "card": moves[played]})
        events += new
    return state, events


def create(exercise):
    if exercise not in EXERCISES:
        raise NotFound("Übung nicht gefunden")
    exercise_id = uuid.uuid4().hex
    _running[exercise_id] = {"exercise": exercise, "step": 0, "version": 0,
                             "state": EXERCISES[exercise]["steps"][0]["setup"]()}
    return _response(exercise_id, [])


def read(exercise_id):
    _find(exercise_id)
    return _response(exercise_id, [])


def act(exercise_id, version, action):
    """Raises NotFound, Stale or ValueError (illegal or unexpected move, with Resi's words)."""
    with _lock:
        entry = _find(exercise_id)
        if version != entry["version"]:
            raise Stale("Veralteter Stand")
        if _done(entry):
            raise ValueError("Die Übung ist schon geschafft")
        if action["type"] == "behalten":
            action = {"type": "behalten", "cards": sorted(action.get("cards") or []),
                      "shown": sorted(action.get("shown") or [])}
        if action not in _actions(entry["state"]):
            raise ValueError("Ungültiger Zug")
        steps = EXERCISES[entry["exercise"]]["steps"]
        step = steps[entry["step"]]
        if action not in step["expected"]:
            raise ValueError(step["why"](action))
        state, events = game.apply(entry["state"], action)
        if moves := EXERCISES[entry["exercise"]].get("moves"):
            state, others = _others(state, moves)
            events += others
        following = steps[entry["step"] + 1] if entry["step"] + 1 < len(steps) else {}
        entry.update(state=following["setup"]() if "setup" in following else state,
                     step=entry["step"] + 1, version=entry["version"] + 1)
        return _response(exercise_id, events)
