"""Game flow: new_game -> legal_actions -> apply."""
import copy
import random
from itertools import combinations

from .cards import CARDS, SEATS, hand_order


def new_game(seed=None):
    ids = list(CARDS)
    random.Random(seed).shuffle(ids)
    return {"phase": "bid", "to_move": 0, "leger": ids[:10],
            "hands": [sorted(ids[10 + s * 11:21 + s * 11], key=hand_order) for s in SEATS],
            "declarer": None, "contract": None, "pile": [], "trick": [], "tricks": [], "result": None}


def legal_actions(state):
    seat, hand = state["to_move"], state["hands"][state["to_move"]]
    match state["phase"]:
        case "bid":
            return [{"type": "fort"}, {"type": "solo"}]
        case "keep":
            return [{"type": "behalten", "cards": sorted(two)} for two in combinations(hand, 2)]
        case "discard":
            return [{"type": "druecken", "card": c} for c in hand]
        case "play":
            legal = hand
            if state["trick"]:
                led = CARDS[state["trick"][0]["card"]]["suit"]
                legal = ([c for c in hand if CARDS[c]["suit"] == led]
                         or [c for c in hand if CARDS[c]["suit"] == "trumpf"] or hand)
            return [{"type": "karte", "card": c} for c in legal]
    return []


def apply(previous, action):
    """Returns (new_state, events). Raises ValueError for an illegal action."""
    if action.get("type") == "behalten":
        action = {"type": "behalten", "cards": sorted(action.get("cards") or [])}
    if action not in legal_actions(previous):
        raise ValueError("Ungültiger Zug")
    state = copy.deepcopy(previous)
    seat = state["to_move"]
    events = []
    match state["phase"]:
        case "bid":
            events.append({"type": action["type"], "seat": seat})
            if action["type"] == "solo":
                _start_play(state, seat, "Solo", events)
            elif seat < 3:
                state["to_move"] = seat + 1
            else:  # everyone passed: Vorhand (seat 0) plays Cego
                state.update(phase="keep", to_move=0, declarer=0, contract="Cego")
                events.append({"type": "contract", "seat": 0, "name": "Cego"})
        case "keep":
            keep = action["cards"]
            state["pile"] = [c for c in state["hands"][seat] if c not in keep]
            state["hands"][seat] = sorted(keep + state["leger"], key=hand_order)
            state["leger"] = []
            state["phase"] = "discard"
            events.append({"type": "exchange", "seat": seat})
        case "discard":
            state["hands"][seat].remove(action["card"])
            state["pile"].append(action["card"])
            _start_play(state, seat, "Cego", events)
        case "play":
            state["hands"][seat].remove(action["card"])
            state["trick"].append({"seat": seat, "card": action["card"]})
            events.append({"type": "karte", "seat": seat, "card": action["card"]})
            if len(state["trick"]) < 4:
                state["to_move"] = (seat + 1) % 4
            else:
                _close_trick(state, events)
    return state, events


def _start_play(state, declarer, contract, events):
    if contract == "Solo":
        events.append({"type": "contract", "seat": declarer, "name": contract})
    state.update(phase="play", to_move=declarer, declarer=declarer, contract=contract)


def _close_trick(state, events):
    led = CARDS[state["trick"][0]["card"]]["suit"]

    def rank(play):
        card = CARDS[play["card"]]
        if card["suit"] == "trumpf":
            return 100 + card["strength"]
        return card["strength"] if card["suit"] == led else 0

    winner = max(state["trick"], key=rank)["seat"]
    state["tricks"].append({"cards": state["trick"], "winner": winner})
    events.append({"type": "trick", "seat": winner})
    state.update(trick=[], to_move=winner)
    if len(state["tricks"]) == 11:
        own = [p["card"] for t in state["tricks"] if t["winner"] == state["declarer"] for p in t["cards"]]
        extra = state["pile"] if state["contract"] == "Cego" else state["leger"]
        total = sum(CARDS[c]["points"] for c in own + extra)
        state.update(phase="done", result={"points": total, "won": total >= 40})
