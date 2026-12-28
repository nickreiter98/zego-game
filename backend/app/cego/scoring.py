"""Settlement. Every one sums to zero: payments[seat] > 0 means the seat receives."""
import math

from .cards import CARDS, SEATS
from .rules import (BERG_FACH, FACH_POINTS, HAND_SIZE, MAX_FACH_WITH_TRICK, RAEUBER_VALUE, SOLO_FACTOR,
                    SPECIAL, TOTAL_POINTS, ULTI_BONUS, WIN_POINTS, trump)


def points(cards):
    return int(sum(CARDS[c]["points"] for c in cards))


def fach(loser_points):
    """39-35 is 1, 34-30 is 2, ..., at most 7 while the losing side has a trick."""
    return min(MAX_FACH_WITH_TRICK, (WIN_POINTS - 1 - loser_points) // FACH_POINTS + 1)


def game_value(fach_count, factor):
    return math.ceil(fach_count * FACH_POINTS * factor / 10) * 10


def _versus_all(declarer, amount):
    return [3 * amount if seat == declarer else -amount for seat in SEATS]


def score_points(contract, declarer_points, tricks_taken, ulti_won=None):
    """A card game (Solo or Leger), from the declarer's points and number of tricks."""
    berg, durch = tricks_taken == 0, tricks_taken == HAND_SIZE
    won = not berg and (durch or declarer_points >= WIN_POINTS)
    count = BERG_FACH if berg or durch else fach(TOTAL_POINTS - declarer_points if won else declarer_points)
    factor = SOLO_FACTOR[won] if contract["kind"] == "solo" else contract["factor"]
    game = game_value(count, factor) * (1 if won else -1)
    ulti = 0
    if contract["ulti"]:
        ulti = ULTI_BONUS[contract["ulti"]] * (1 if ulti_won else -1)
    return {"kind": contract["kind"], "won": won, "declarer_points": declarer_points, "tricks_taken": tricks_taken,
            "fach": count, "factor": factor, "game": game, "ulti_won": ulti_won if contract["ulti"] else None,
            "ulti": ulti, "payments": _versus_all(contract["declarer"], game + ulti)}


def _cards_in(tricks):
    return [p["card"] for t in tricks for p in t["cards"]]


def _raeuber(contract, tricks):
    """Everyone against everyone: whoever has the most points loses."""
    by_seat = [points(_cards_in(t for t in tricks if t["winner"] == s)) for s in SEATS]
    jungfrau = any(all(t["winner"] != s for t in tricks) for s in SEATS)
    value = RAEUBER_VALUE * (2 if jungfrau else 1)
    losers = [s for s in SEATS if by_seat[s] == max(by_seat)]
    if contract["declarer"] in losers:  # the declarer pays double, also on a tie
        losers, value = [contract["declarer"]], value * 2
    winners = 4 - len(losers)
    return {"kind": "raeuber", "losers": losers, "jungfrau": jungfrau, "points_by_seat": by_seat,
            "payments": [-value * winners if s in losers else value * len(losers) for s in SEATS]}


def score(state):
    contract, tricks = state["contract"], state["tricks"]
    if contract["kind"] == "raeuber":
        return _raeuber(contract, tricks)
    declarer = contract["declarer"]
    own = [t for t in tricks if t["winner"] == declarer]
    if contract["kind"] == "special":
        special = SPECIAL[contract["id"]]
        won = len(own) == special["tricks"]
        return {"kind": "special", "won": won, "tricks_taken": len(own),
                "payments": _versus_all(declarer, special["value"] if won else -special["value"])}
    # What was put away counts for the declarer; in a Solo the unseen Leger does once they have a trick.
    extra = state["pile"] if contract["kind"] == "leger" else state["leger"] if own else []
    ulti_won = None
    if contract["ulti"]:
        last = tricks[-1]
        ulti_won = last["winner"] == declarer and {"seat": declarer, "card": trump(contract["ulti"])} in last["cards"]
    return score_points(contract, points(_cards_in(own) + extra), len(own), ulti_won)
