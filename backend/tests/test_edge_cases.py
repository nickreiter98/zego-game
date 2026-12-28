"""Defects found while testing against specs/complete-rules/spec.md."""
import random
import threading
import time

from app import cego
from app.bots import smart_bot
from app.games import service

from test_complete_rules import IDS, names, play, playing, say, with_hands


class Rigged(random.Random):
    """Every chance comes up: what a bot still does not bid, it never bids."""

    def random(self):
        return 0.0

    def choice(self, seq):
        return seq[-1]


def bot_bid(state, rng):
    return smart_bot.choose(cego.view_for(state, state["to_move"]), rng)["type"]


def trumps(hand):
    return sorted((cego.CARDS[c]["strength"] for c in hand if cego.CARDS[c]["suit"] == "trumpf"), reverse=True)


def test_bots_never_bid_for_variety():
    """Example 16: no lucky draw makes a bot venture a game its hand does not justify."""
    for seed in range(1500):
        state = with_hands(seed=seed)
        hand = state["hands"][0]
        if len(trumps(hand)) < 7:
            assert bot_bid(state, Rigged()) != "soloUlti", names(hand)

        sonder = say(state, "fort", "fort", "fort", "fort")
        if len(trumps(hand)) > 3:
            assert bot_bid(sonder, Rigged()) == "fort", names(hand)

        # Vorhand answering a raise: nothing above eine Halbe, and that only with a top trump.
        raising = say(sonder, "fort", "fort", "fort", "fort")
        for level in range(1, 7):
            raising["bid"].update(level=level, answering=True)
            raising["to_move"] = raising["bid"]["holder"] = 0
            if level >= 2 or not trumps(hand) or trumps(hand)[0] < 19:
                assert bot_bid(raising, Rigged()) == "gut", (level, names(hand))


def test_bots_know_that_a_played_open_card_cannot_win():
    # Seat 0 led its open Herz King, seat 1 is in front with the Ritter: seat 2 smears the Bube.
    state = playing([["Herz-Hanor", "Pig-07"], ["Herz-Ritter", "Pig-08"], ["Herz-Bue", "Herz-04"],
                     ["Herz-03", "Pig-09"]], kind="halbe", shown=["Herz-Hanor"])
    state = play(state, "Herz-Hanor", "Herz-Ritter")
    action = smart_bot.choose(cego.view_for(state, 2), random.Random(0))
    assert action == {"type": "karte", "card": IDS["Herz-Bue"]}


def test_bots_cope_with_a_lone_open_card_in_the_trick():
    state = playing([["Herz-Hanor", "Pig-07"], ["Herz-Ritter", "Herz-04"], ["Pig-08", "Pig-09"],
                     ["Kreuz-07", "Kreuz-08"]], kind="halbe", shown=["Herz-Hanor"])
    state = play(state, "Herz-Hanor")
    # Either card takes the trick from the open King: the bot wins it cheaply.
    action = smart_bot.choose(cego.view_for(state, 1), random.Random(0))
    assert action == {"type": "karte", "card": IDS["Herz-04"]}


def race(function, *args):
    """Two requests with the same version at once. Returns what each ran into."""
    outcomes = []

    def run():
        try:
            function(*args)
            outcomes.append("ok")
        except service.Stale:
            outcomes.append("stale")
        except ValueError:
            outcomes.append("illegal")

    threads = [threading.Thread(target=run) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return sorted(outcomes)


def test_simultaneous_requests_only_count_once(monkeypatch):
    monkeypatch.setattr(service, "rng", random.Random(5))
    game = service.create()

    def slow(view, rng):
        time.sleep(0.02)
        return view["legal_actions"][0]

    monkeypatch.setattr(smart_bot, "choose", slow)
    action = game["view"]["legal_actions"][0]
    assert race(service.act, game["id"], 0, action) == ["ok", "stale"]
    assert service.read(game["id"])["version"] == 1

    current = service.read(game["id"])
    while current["view"]["phase"] != "done":
        current = service.act(game["id"], current["version"], current["view"]["legal_actions"][0])
    assert race(service.next_round, game["id"], current["version"]) == ["ok", "stale"]
    assert service.read(game["id"])["view"]["round"] == 2
