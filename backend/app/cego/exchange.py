"""The exchange with the Leger."""
from itertools import combinations

from .cards import CARDS, hand_order
from .rules import GEISS, STEP


def _is_leere(card):
    return CARDS[card]["suit"] != "trumpf" and CARDS[card]["strength"] <= 4


def keep_actions(hand, kind):
    """`cards` are kept face down, `shown` are laid open."""
    def action(cards, shown=()):
        return {"type": "behalten", "cards": sorted(cards), "shown": sorted(shown)}

    leere = [c for c in hand if _is_leere(c)]
    match kind:
        case "cego":
            return [action(two) for two in combinations(hand, 2)]
        case "eine":
            return [action([c]) for c in hand]
        case "halbe":
            return [action([keep], [shown]) for shown in hand if CARDS[shown]["suit"] != "trumpf"
                    for keep in hand if keep != shown]
        case "zweiLeere" | "zweiVerschiedene":
            same = kind == "zweiLeere"
            return [action([], two) for two in combinations(leere, 2)
                    if (CARDS[two[0]]["suit"] == CARDS[two[1]]["suit"]) == same]
        case "eineLeere":
            return [action([], [c]) for c in leere]
        case "geiss":
            return [action([GEISS])] if GEISS in hand else []
    raise ValueError(f"Unbekanntes Spiel: {kind}")


def take_leger(state, action):
    """Put the hand away (it counts for the declarer) and pick up the Leger."""
    seat = state["contract"]["declarer"]
    held = action["cards"] + action["shown"]
    state["pile"] = [c for c in state["hands"][seat] if c not in held]
    state["found"] = list(state["leger"])
    state["hands"][seat] = sorted(held + state["leger"], key=hand_order)
    state["shown"] = list(action["shown"])
    state["leger"] = []


def discard_actions(state):
    contract = state["contract"]
    # Halbe: one of the cards found. Otherwise any card that does not lie open.
    hand = state["hands"][contract["declarer"]]
    choices = state["found"] if contract["id"] == "halbe" else [c for c in hand if c not in state["shown"]]
    return [{"type": "druecken", "card": c} for c in sorted(choices, key=hand_order)]


def discard(state, card):
    state["hands"][state["contract"]["declarer"]].remove(card)
    state["pile"].append(card)


def needs_discard(kind):
    return STEP[kind]["discard"]
