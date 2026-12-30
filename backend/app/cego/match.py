"""A game of several rounds: the dealer moves on and the scores add up."""
import random

from . import game, views

ROUNDS = 12
FIRST_DEALER = 3


def new_match(seed=None, rounds=ROUNDS):
    rng = random.Random(seed)
    seeds = [rng.getrandbits(64) for _ in range(rounds)]
    return {"seeds": seeds, "rounds": rounds, "round": 1, "totals": [0, 0, 0, 0], "history": [],
            "state": game.new_game(seeds[0], FIRST_DEALER)}


def game_over(match):
    return match["round"] == match["rounds"] and match["state"]["phase"] == "done"


def apply(match, action):
    """Returns (new_match, events). Raises ValueError for an illegal action."""
    state, events = game.apply(match["state"], action)
    match = {**match, "state": state}
    if state["phase"] == "done":
        contract, payments = state["contract"], state["result"]["payments"]
        match["totals"] = [a + b for a, b in zip(match["totals"], payments)]
        match["history"] = match["history"] + [{
            "round": match["round"], "contract": contract["name"], "declarer": contract["declarer"],
            "payments": payments}]
    return match, events


def next_round(match):
    if match["state"]["phase"] != "done":
        raise ValueError("Die Runde läuft noch")
    if game_over(match):
        raise ValueError("Das Spiel ist zu Ende")
    number = match["round"] + 1
    dealer = (FIRST_DEALER + number - 1) % 4
    return {**match, "round": number, "state": game.new_game(match["seeds"][number - 1], dealer)}


def view_for(match, seat):
    return {**views.view_for(match["state"], seat), "round": match["round"], "rounds": match["rounds"],
            "totals": list(match["totals"]), "history": list(match["history"]), "game_over": game_over(match)}
