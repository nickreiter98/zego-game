"""One round: new_game -> legal_actions -> apply. Seats 0-3 counter-clockwise."""
import copy
import random

from . import bidding, exchange, play, scoring
from .cards import CARDS, SEATS, hand_order
from .rules import SPECIAL


def new_game(seed=None, dealer=3):
    ids = list(CARDS)
    random.Random(seed).shuffle(ids)
    vorhand = (dealer + 1) % 4
    return {"phase": "bid", "to_move": vorhand, "dealer": dealer, "vorhand": vorhand, "leger": ids[:10],
            "hands": [sorted(ids[10 + s * 11:21 + s * 11], key=hand_order) for s in SEATS],
            "bid": bidding.start(vorhand), "contract": None,
            "pile": [],   # put away by the declarer
            "found": [],  # picked up from the Leger
            "shown": [],  # laid open, never wins a trick
            "trick": [], "tricks": [], "result": None}


def legal_actions(state):
    match state["phase"]:
        case "bid":
            return bidding.actions(state)
        case "keep":
            return exchange.keep_actions(state["hands"][state["to_move"]], state["contract"]["id"])
        case "discard":
            return exchange.discard_actions(state)
        case "play":
            return [{"type": "karte", "card": c} for c in play.legal_cards(state)]
    return []


def open_hand(state):
    """In Bettelmord/Piccolomord the declarer's hand lies open after their first card."""
    contract = state["contract"]
    if (state["phase"] == "play" and contract["kind"] == "special" and SPECIAL[contract["id"]]["open"]
            and (state["tricks"] or any(p["seat"] == contract["declarer"] for p in state["trick"]))):
        return contract["declarer"]
    return None


def _normalize(action):
    if action.get("type") == "behalten":
        return {"type": "behalten", "cards": sorted(action.get("cards") or []),
                "shown": sorted(action.get("shown") or [])}
    return action


def apply(previous, action):
    """Returns (new_state, events). Raises ValueError for an illegal action."""
    action = _normalize(action)
    if action not in legal_actions(previous):
        raise ValueError("Ungültiger Zug")
    state = copy.deepcopy(previous)
    seat = state["to_move"]
    events = []
    match state["phase"]:
        case "bid":
            event = bidding.announce(state, action)
            state["bid"]["said"][seat] = event
            events.append(event)
            contract = bidding.apply(state, action)
            if contract:
                _settle_contract(state, contract, events)
        case "keep":
            exchange.take_leger(state, action)
            events.append({"type": "exchange", "seat": seat, "shown": list(state["shown"])})
            if exchange.needs_discard(state["contract"]["id"]):
                state["phase"] = "discard"
            else:
                state["phase"] = "play"
        case "discard":
            exchange.discard(state, action["card"])
            state["phase"] = "play"
        case "play":
            was_open = open_hand(state)
            play.play_card(state, action["card"], events)
            if state["phase"] == "done":
                state["result"] = scoring.score(state)
            elif was_open is None and open_hand(state) is not None:
                owner = open_hand(state)
                at = next(i for i, e in enumerate(events) if e["type"] == "karte") + 1
                events.insert(at, {"type": "open_hand", "seat": owner, "cards": list(state["hands"][owner])})
    return state, events


def _settle_contract(state, contract, events):
    declarer = contract["declarer"]
    state.update(contract=contract, to_move=declarer, phase="keep" if contract["kind"] == "leger" else "play")
    if contract["kind"] == "raeuber":
        state["to_move"] = state["vorhand"]
    events.append({"type": "contract", "seat": declarer, "name": contract["name"], "contract": dict(contract)})
