"""The backend acceptance examples of specs/complete-rules/spec.md, numbered as there."""
import copy
import random

import pytest
from fastapi.testclient import TestClient

from app import cego
from app.bots import random_bot, smart_bot
from app.cego import match as matches
from app.cego import scoring
from app.games import service
from app.main import app

IDS = {card["name"]: i for i, card in cego.CARDS.items()}
LADDER = ["cego", "halbe", "eine", "zweiLeere", "zweiVerschiedene", "eineLeere", "geiss"]


def ids(*names):
    return [IDS[name] for name in names]


def names(cards):
    return [cego.CARDS[c]["name"] for c in cards]


def types(state):
    return [a["type"] for a in cego.legal_actions(state)]


def say(state, *actions):
    for action in actions:
        action = {"type": action} if isinstance(action, str) else action
        state, _ = cego.apply(state, action)
    return state


def play(state, *cards):
    return say(state, *[{"type": "karte", "card": IDS[c]} for c in cards])


def with_hands(*hands, seed=0):
    """A new game in which the given seats hold the named cards; the rest is dealt as it falls."""
    state = cego.new_game(seed)
    given = [ids(*h) for h in hands]
    used = {c for h in given for c in h}
    rest = [c for c in cego.CARDS if c not in used]
    random.Random(seed).shuffle(rest)
    for seat in range(4):
        own = given[seat] if seat < len(given) else []
        fill = 11 - len(own)
        state["hands"][seat] = own + rest[:fill]
        rest = rest[fill:]
    state["leger"] = rest
    return state


def contract(kind, declarer=0, **over):
    return cego.make_contract(kind, declarer, **over)


def playing(hands, kind="cego", declarer=0, to_move=None, shown=(), **over):
    """A state in the play phase with exactly these hands."""
    state = cego.new_game(0)
    state.update(phase="play", contract=contract(kind, declarer, **over), shown=ids(*shown),
                 hands=[ids(*h) for h in hands], to_move=declarer if to_move is None else to_move)
    return state


def test_01_new_game():
    match = matches.new_match(1)
    view = matches.view_for(match, 0)
    assert (view["round"], view["dealer"], view["vorhand"], view["to_move"]) == (1, 3, 0, 0)
    assert view["hand_sizes"] == [11] * 4 and len(view["hand"]) == 11
    assert view["leger_size"] == 10
    assert view["totals"] == [0] * 4 and view["game_over"] is False
    created = TestClient(app).post("/api/games").json()["view"]
    assert (created["round"], created["dealer"], created["to_move"]) == (1, 3, 0)


def test_02_trick_rules():
    def legal(hand):
        state = playing([["Herz-Dame"], hand])
        state = play(state, "Herz-Dame")
        return sorted(names(a["card"] for a in cego.legal_actions(state)))

    assert legal(["Herz-01", "Geiss", "Pig-07"]) == ["Herz-01"]
    assert legal(["Geiss", "Truck05", "Pig-07"]) == ["Geiss", "Truck05"]  # no need to overtrump
    assert legal(["Kreuz-08", "Pig-07"]) == ["Kreuz-08", "Pig-07"]

    led = playing([["Truck10"], ["Truck02", "Kreuz-07"]])
    assert names(a["card"] for a in cego.legal_actions(play(led, "Truck10"))) == ["Truck02"]

    def winner(*cards):
        state = playing([[c] for c in cards])
        return play(state, *cards)["tricks"][0]["winner"]

    assert winner("Herz-04", "Herz-01", "Herz-02", "Herz-03") == 1
    assert winner("Karo-04", "Karo-01", "Karo-02", "Karo-03") == 1
    assert winner("Herz-01", "Herz-Bue", "Herz-02", "Herz-03") == 1
    assert winner("Pig-07", "Pig-10", "Pig-08", "Pig-09") == 1
    assert winner("Herz-Hanor", "Geiss", "Herz-Dame", "Kreuz-Hanor") == 1


def test_03_bidding():
    state = with_hands()
    state = say(state, *["fort"] * 4)  # the solo round
    assert state["bid"]["stage"] == "sonder"
    state = say(state, *["fort"] * 4)  # the special round
    assert state["bid"]["stage"] == "steigern" and state["bid"]["holder"] == 0 and state["bid"]["level"] == 0
    assert state["to_move"] == 1 and types(state) == ["gut", "hoeher"]
    state = say(state, "hoeher")
    assert state["to_move"] == 0 and types(state) == ["gut", "selbst"]
    assert state["bid"]["level"] == 1
    state = say(state, "selbst")
    assert state["to_move"] == 1
    state = say(state, "gut", "gut", "gut")
    assert state["to_move"] == 0 and types(state) == ["spielen", "hoeher"]  # no Räuber after a raise
    raised = say(state, "hoeher")
    assert raised["contract"]["id"] == "eine" and raised["phase"] == "keep"

    # A hand of trumps only cannot lay a card open for the Halbe: the step is not offered.
    state = with_hands([], [f"Truck{n:02}" for n in range(2, 13)])
    state = say(state, *["fort"] * 8)
    assert types(state) == ["gut"]


@pytest.mark.parametrize("kind,keep,shown,discard", [
    ("cego", 2, 0, True), ("halbe", 1, 1, True), ("eine", 1, 0, False), ("zweiLeere", 0, 2, True),
    ("zweiVerschiedene", 0, 2, True), ("eineLeere", 0, 1, False), ("geiss", 1, 0, False),
])
def test_04_exchange(kind, keep, shown, discard):
    state = with_hands(["Geiss", "Truck05", "Herz-01", "Herz-02", "Pig-07", "Pig-Dame", "Karo-03",
                        "Kreuz-09", "Truck10", "Mund", "Gstiess"])
    state.update(phase="keep", contract=contract(kind), to_move=0)
    leger = set(state["leger"])
    action = cego.legal_actions(state)[0]
    assert (action["type"], len(action["cards"]), len(action["shown"])) == ("behalten", keep, shown)
    if kind == "geiss":
        assert names(action["cards"]) == ["Geiss"]
    state, _ = cego.apply(state, action)
    assert leger <= set(state["hands"][0]) and state["leger"] == []
    assert state["shown"] == action["shown"]
    assert (state["phase"] == "discard") == discard
    if discard:
        assert len(state["hands"][0]) == 12
        state, _ = cego.apply(state, cego.legal_actions(state)[0])
    assert state["phase"] == "play" and len(state["hands"][0]) == 11 and state["to_move"] == 0
    assert len(state["pile"]) == 10  # everything put away counts for the declarer
    assert sorted(state["pile"] + [c for h in state["hands"] for c in h]) == list(range(1, 55))


def test_05_discard_choices():
    hand = ["Herz-01", "Herz-02", "Pig-07", "Truck02", "Truck03", "Truck04", "Truck05", "Truck06",
            "Truck07", "Truck08", "Truck09"]
    for kind in ["halbe", "zweiLeere", "zweiVerschiedene"]:
        state = with_hands(hand)
        state.update(phase="keep", contract=contract(kind), to_move=0)
        found = sorted(state["leger"])
        state, _ = cego.apply(state, cego.legal_actions(state)[0])
        assert sorted(a["card"] for a in cego.legal_actions(state)) == found, kind
        assert any(cego.CARDS[c]["suit"] == "trumpf" for c in found)
    same, different = (with_hands(hand), with_hands(hand))
    same.update(phase="keep", contract=contract("zweiLeere"), to_move=0)
    different.update(phase="keep", contract=contract("zweiVerschiedene"), to_move=0)
    assert [sorted(names(a["shown"])) for a in cego.legal_actions(same)] == [["Herz-01", "Herz-02"]]
    assert sorted(sorted(names(a["shown"])) for a in cego.legal_actions(different)) == [
        ["Herz-01", "Pig-07"], ["Herz-02", "Pig-07"]]


def test_06_open_cards():
    # An open card never wins a trick.
    state = playing([["Herz-01"], ["Herz-04"], ["Herz-03"], ["Kreuz-07"]], shown=["Herz-01"])
    assert play(state, "Herz-01", "Herz-04", "Herz-03", "Kreuz-07")["tricks"][0]["winner"] == 2

    # With one, it opens trick 1.
    state = playing([["Herz-01", "Gstiess"], ["Pig-07"], ["Pig-08"], ["Pig-09"]], shown=["Herz-01"])
    assert names(a["card"] for a in cego.legal_actions(state)) == ["Herz-01"]

    def two_open(first, second):
        state = playing([[first, second, "Truck02"],
                         ["Truck03", "Truck04", "Truck05"],
                         ["Truck06", "Truck07", "Truck10"],
                         ["Truck08", "Truck09", "Truck11"]], shown=[first, second])
        legal = lambda s: names(a["card"] for a in cego.legal_actions(s))
        assert sorted(legal(state)) == sorted([first, second])
        state = play(state, first, "Truck03", "Truck06", "Truck09")
        assert state["to_move"] == 0 and legal(state) == [second]
        return play(state, second, "Truck04", "Truck10", "Truck08")

    # Trick 1 is won by seat 3 with Truck09, trick 2 by seat 2 with Truck10: the higher card leads.
    assert two_open("Herz-01", "Pig-07")["to_move"] == 2

    # Equal height in different suits: Kreuz before Pik.
    state = playing([["Pig-07", "Kreuz-07", "Truck02"], ["Pig-Hanor", "Kreuz-08", "Truck03"],
                     ["Pig-08", "Kreuz-Hanor", "Truck04"], ["Pig-09", "Kreuz-09", "Truck05"]],
                    shown=["Pig-07", "Kreuz-07"])
    state = play(state, "Pig-07", "Pig-Hanor", "Pig-08", "Pig-09")
    state = play(state, "Kreuz-07", "Kreuz-08", "Kreuz-Hanor", "Kreuz-09")
    assert [t["winner"] for t in state["tricks"]] == [1, 2] and state["to_move"] == 2


def test_07_solo_and_ulti():
    # The blind stays unseen and counts for the soloist only with a trick.
    state = with_hands()
    state = say(state, "solo", "fort", "fort", "fort", "fort", "fort", "fort")
    assert state["contract"]["id"] == "solo" and state["phase"] == "play"
    assert len(state["leger"]) == 10 and state["to_move"] == 0
    blind = sum(cego.CARDS[c]["points"] for c in state["leger"])
    none = dict(state, phase="done", tricks=[{"winner": 1, "cards": []}] * 11)
    assert scoring.score(none)["declarer_points"] == 0
    one = dict(none, tricks=[{"winner": 0, "cards": []}] + none["tricks"][1:])
    assert scoring.score(one)["declarer_points"] == blind

    # Solo-Ulti overbids a Solo, ends the bidding and allows no Gegensolo.
    state = with_hands(["Truck09"], ["Geiss"])
    state = say(state, "solo")
    assert {"type": "soloUlti", "ulti": 1} in cego.legal_actions(state)
    assert "solo" not in types(state)
    state = say(state, {"type": "soloUlti", "ulti": 1})
    assert state["phase"] == "play" and state["contract"]["ulti"] == 1
    assert state["contract"]["declarer"] == 1 and state["to_move"] == 1

    # The Ulti card is held back while another card is legal.
    state = playing([["Geiss", "Truck05"], ["Truck09"]], kind="soloUlti", ulti=1)
    assert names(a["card"] for a in cego.legal_actions(state)) == ["Truck05"]
    state = playing([["Truck09"], ["Geiss", "Truck05"]], kind="soloUlti", declarer=1, ulti=1, to_move=0)
    assert names(a["card"] for a in cego.legal_actions(play(state, "Truck09"))) == ["Truck05"]


def test_08_gegensolo():
    state = with_hands()
    state = say(state, "fort", "solo", "fort", "fort")  # seat 1 is the soloist
    assert state["bid"]["stage"] == "gegensolo" and state["to_move"] == 2
    assert types(state) == ["fort", "gegensolo"]
    state = say(state, "fort")
    assert state["to_move"] == 3
    state = say(state, "gegensolo")
    assert state["bid"]["stage"] == "steigern" and state["bid"]["holder"] == 3
    assert state["bid"]["queue"] == [0, 2]  # without the soloist
    state = say(state, "gut", "gut")
    assert state["to_move"] == 3 and "raeuber" not in types(state)
    state = say(state, "spielen")
    assert (state["contract"]["id"], state["contract"]["factor"], state["contract"]["gegensolo"]) == ("cego", 2, True)


def test_09_special_games():
    state = with_hands()
    state = say(state, *["fort"] * 4, "piccolo")
    assert types(state) == ["fort", "bettelmord", "piccolomord"]
    state = say(state, "bettelmord", "fort", "fort")
    assert state["contract"]["id"] == "bettelmord" and state["contract"]["declarer"] == 1
    assert state["phase"] == "play" and state["to_move"] == 1

    def outcome(kind, taken):
        tricks = [{"winner": 0 if i < taken else 1, "cards": []} for i in range(11)]
        return scoring.score({"contract": contract(kind), "tricks": tricks})

    for kind, needed, value in [("bettel", 0, 30), ("piccolo", 1, 40), ("bettelmord", 0, 60), ("piccolomord", 1, 80)]:
        assert outcome(kind, needed)["won"] and outcome(kind, needed)["payments"] == [3 * value] + [-value] * 3
        assert outcome(kind, needed + 1)["payments"] == [-3 * value] + [value] * 3
    assert not outcome("piccolo", 0)["won"]


def test_10_raeuber():
    state = say(with_hands(), *["fort"] * 8, "gut", "gut", "gut")
    assert state["to_move"] == 0 and types(state) == ["spielen", "hoeher", "raeuber"]
    state = say(state, "raeuber")
    assert state["phase"] == "play" and state["to_move"] == 0 and len(state["leger"]) == 10
    rng = random.Random(4)
    while state["phase"] != "done":
        state, _ = cego.apply(state, rng.choice(cego.legal_actions(state)))
    assert len(state["leger"]) == 10 and sum(state["result"]["payments"]) == 0

    def trick(winner, high):
        return {"winner": winner, "cards": [{"seat": s, "card": c} for s, c in
                                            enumerate(ids(high, "Herz-04", "Pig-07", "Kreuz-07"))]}

    def score(declarer, *tricks):
        return scoring.score({"contract": contract("raeuber", declarer), "tricks": list(tricks)})["payments"]

    every = [trick(0, "Truck05"), trick(1, "Gstiess"), trick(2, "Mund"), trick(3, "Truck06")]
    # seats 1 and 2 are tied for the most points: each pays 30 to each non-loser
    assert score(0, *every) == [60, -60, -60, 60]
    assert score(1, *every) == [60, -180, 60, 60]  # the declarer pays double, also on a tie
    single = every[:2] + [trick(2, "Truck07"), trick(3, "Truck06")]
    assert score(0, *single) == [30, -90, 30, 30]
    assert score(0, *every[:3]) == [120, -120, -120, 120]  # Jungfrau doubles


def test_11_scoring():
    def paid(kind, points, taken=5, **over):
        result = scoring.score_points(contract(kind, **over), points, taken)
        return result["game"], result["fach"], result["won"]

    assert paid("halbe", 34) == (-20, 2, False)
    assert paid("eine", 41) == (20, 1, True)
    assert paid("solo", 34) == (-10, 2, False)
    assert paid("solo", 45) == (20, 2, True)
    assert paid("cego", 0, taken=0) == (-40, 8, False)
    assert paid("cego", 79, taken=11) == (40, 8, True)
    assert paid("cego", 39) == (-10, 1, False)
    assert paid("cego", 40) == (10, 1, True)
    assert paid("cego", 2) == (-40, 7, False)
    assert paid("cego", 34, gegensolo=True) == (-20, 2, False)
    assert scoring.score_points(contract("halbe"), 34, 5)["payments"] == [-60, 20, 20, 20]


@pytest.mark.parametrize("ulti,bonus,card", [(1, 50, "Geiss"), (2, 30, "Truck02"), (3, 20, "Truck03")])
def test_12_solo_ulti(ulti, bonus, card):
    def result(last_winner, blind):
        first = {"winner": 1, "cards": []}
        last = {"winner": last_winner, "cards": [{"seat": 0, "card": IDS[card]}]}
        return scoring.score({"contract": contract("soloUlti", ulti=ulti), "leger": ids(*blind), "pile": [],
                              "tricks": [first] * 10 + [last]})

    won = result(0, ["Gstiess"])  # the Ulti made, the Solo lost
    assert won["ulti_won"] and not won["won"]
    assert won["payments"][1] == -(bonus + won["game"])
    lost = result(2, ["Gstiess"])
    assert not lost["ulti_won"] and lost["payments"][1] == bonus - lost["game"]


def finish_round(client, game, rng):
    url = f"/api/games/{game['id']}/actions"
    while game["view"]["phase"] != "done":
        action = rng.choice(game["view"]["legal_actions"])
        response = client.post(url, json={"version": game["version"], **action})
        assert response.status_code == 200, response.text
        game = response.json()
    return game


def next_round(client, game):
    return client.post(f"/api/games/{game['id']}/rounds", json={"version": game["version"]})


def test_13_and_14_rounds_until_game_over(monkeypatch):
    monkeypatch.setattr(service, "rng", random.Random(13))
    client, rng = TestClient(app), random.Random(13)
    game = client.post("/api/games").json()
    assert next_round(client, game).status_code == 422  # example 13: the round is not finished
    totals = [0] * 4
    for number in range(1, 13):
        assert (game["view"]["round"], game["view"]["dealer"]) == (number, (3 + number - 1) % 4)
        assert game["view"]["totals"] == totals and game["view"]["game_over"] is False
        game = finish_round(client, game, rng)
        payments = game["view"]["result"]["payments"]
        totals = [a + b for a, b in zip(totals, payments)]
        assert game["view"]["totals"] == totals and sum(totals) == 0
        assert [h["payments"] for h in game["view"]["history"]][-1] == payments
        assert len(game["view"]["history"]) == number
        if number < 12:
            game = next_round(client, game).json()
    assert game["view"]["game_over"] is True  # example 14
    assert next_round(client, game).status_code == 422


def test_15_stale_and_illegal(monkeypatch):
    monkeypatch.setattr(service, "rng", random.Random(15))
    client = TestClient(app)
    game = client.post("/api/games").json()
    url = f"/api/games/{game['id']}"
    assert client.post(url + "/actions", json={"version": 9, "type": "fort"}).status_code == 409
    assert client.post(url + "/rounds", json={"version": 9}).status_code == 409
    for bad in [{"type": "raeuber"}, {"type": "karte", "card": 1}, {"type": "behalten", "cards": [1, 2], "shown": []},
                {"type": "soloUlti", "ulti": 9}]:
        assert client.post(url + "/actions", json={"version": 0, **bad}).status_code == 422
    assert client.get(url).json()["view"] == game["view"]
    assert client.get("/api/games/nope").status_code == 404
    assert client.post("/api/games/nope/rounds", json={"version": 0}).status_code == 404


def visible_cards(view):
    cards = list(view["hand"]) + list(view["shown"]) + [p["card"] for p in view["trick"]]
    cards += [p["card"] for p in (view["last_trick"] or {"cards": []})["cards"]]
    cards += (view["open_hand"] or {"cards": []})["cards"]
    for action in view["legal_actions"]:
        cards += action.get("cards", []) + action.get("shown", []) + ([action["card"]] if "card" in action else [])
    return set(cards)


def test_15_view_leaks_nothing():
    rng = random.Random(150)
    seen = set()
    for seed in range(400):
        state = cego.new_game(seed, dealer=seed % 4)
        while True:
            for seat in range(4):
                view = cego.view_for(state, seat)
                assert not {"hands", "leger", "pile", "found"} & set(view)
                public = set(state["hands"][seat]) | set(state["shown"]) | {p["card"] for p in state["trick"]}
                public |= {p["card"] for t in state["tricks"][-1:] for p in t["cards"]}
                owner = cego.open_hand(state)
                if owner is not None:
                    public |= set(state["hands"][owner])
                assert visible_cards(view) <= public
                # Exchanging cards nobody may see must not change the view.
                hidden = [("leger", None, i) for i in range(len(state["leger"]))]
                hidden += [("pile", None, i) for i in range(len(state["pile"]))]
                hidden += [("hands", s, i) for s in range(4) if s not in (seat, owner)
                           for i, c in enumerate(state["hands"][s]) if c not in state["shown"]]
                if len(hidden) > 1:
                    a, b = rng.sample(hidden, 2)
                    other = copy.deepcopy(state)
                    pile_of = lambda s, spot: s[spot[0]] if spot[1] is None else s[spot[0]][spot[1]]
                    first, second = pile_of(other, a), pile_of(other, b)
                    first[a[2]], second[b[2]] = second[b[2]], first[a[2]]
                    mine = cego.view_for(other, seat)
                    mine["legal_actions"], view["legal_actions"] = [], []
                    assert mine == view
            seen.add(state["phase"])
            if state["phase"] == "done":
                break
            actions = cego.legal_actions(state)
            state, events = cego.apply(state, rng.choice(actions))
            for event in events:
                assert event["type"] == "karte" or "card" not in event
    assert seen == {"bid", "keep", "discard", "play", "done"}


KINDS = {"solo", "soloUlti", "gegensolo", "bettel", "piccolo", "bettelmord", "piccolomord", "raeuber", *LADDER}


def test_16_simulation():
    rng = random.Random(16)
    for seed in range(200):
        match = matches.new_match(seed)
        while True:
            steps = 0
            while match["state"]["phase"] != "done":
                view = matches.view_for(match, match["state"]["to_move"])
                match, _ = matches.apply(match, smart_bot.choose(view, rng))
                steps += 1
                assert steps < 200
            state = match["state"]
            cards = state["pile"] + state["leger"] + [p["card"] for t in state["tricks"] for p in t["cards"]]
            assert sorted(cards) == list(range(1, 55))
            if match["round"] == 12:
                break
            match = matches.next_round(match)
        assert sum(match["totals"]) == 0 and len(match["history"]) == 12
        assert matches.view_for(match, 0)["game_over"]


def random_bidder(view, rng, eagerness):
    """Test-only: bids at random, `eagerness` being how readily it raises; then plays like a bot."""
    if view["phase"] != "bid":
        return smart_bot.choose(view, rng)
    actions = view["legal_actions"]
    raising = [a for a in actions if a["type"] in ("hoeher", "selbst")]
    if raising and rng.random() < eagerness:
        return raising[0]
    passing = [a for a in actions if a["type"] == "fort"]
    if passing and rng.random() < 0.8:
        return passing[0]
    return rng.choice(actions)


def expected_payments(state):
    """The settlement written again from the rulebook, independent of cego/scoring.py."""
    contract, tricks, declarer = state["contract"], state["tricks"], state["contract"]["declarer"]
    value = {"Hanor": 4.5, "Dame": 3.5, "Ritter": 2.5, "Bue": 1.5, "Gstiess": 4.5, "Mund": 4.5, "Geiss": 4.5}

    def total(cards):
        return sum(value.get(cego.CARDS[c]["name"].split("-")[-1], 0.5) for c in cards)

    taken = [[p["card"] for t in tricks if t["winner"] == s for p in t["cards"]] for s in range(4)]
    own = sum(t["winner"] == declarer for t in tricks)
    per_opponent = lambda amount: [3 * amount if s == declarer else -amount for s in range(4)]
    if contract["kind"] == "raeuber":
        points = [total(cards) for cards in taken]
        worth = 60 if not all(taken) else 30
        losers = [s for s in range(4) if points[s] == max(points)]
        if declarer in losers:
            losers, worth = [declarer], worth * 2
        return [-worth * (4 - len(losers)) if s in losers else worth * len(losers) for s in range(4)]
    if contract["kind"] == "special":
        fixed, needed = {"bettel": (30, 0), "piccolo": (40, 1), "bettelmord": (60, 0),
                         "piccolomord": (80, 1)}[contract["id"]]
        return per_opponent(fixed if own == needed else -fixed)
    aside = state["pile"] if contract["kind"] == "leger" else state["leger"] if own else []
    points = total(taken[declarer] + aside)
    assert points == int(points)
    won = own == 11 or own > 0 and points >= 40
    loser = 79 - points if won else points
    steps = 8 if own in (0, 11) else next(f for f, low in enumerate([35, 30, 25, 20, 15, 10, 0], 1) if loser >= low)
    if contract["kind"] == "solo":
        factor = 2 if won else 1
    else:
        factor = LADDER.index(contract["id"]) + 1 + contract["gegensolo"]
    game = -(-steps * 5 * factor // 10) * 10 * (1 if won else -1)
    if contract["ulti"]:
        made = tricks[-1]["winner"] == declarer and any(
            p["seat"] == declarer and p["card"] == IDS["Geiss"] + contract["ulti"] - 1 for p in tricks[-1]["cards"])
        game += {1: 50, 2: 30, 3: 20}[contract["ulti"]] * (1 if made else -1)
    return per_opponent(game)


def assert_card_rules(state, card):
    """Following suit, trumping and the held-back Ulti card, written again from the rulebook."""
    seat, contract, hand = state["to_move"], state["contract"], state["hands"][state["to_move"]]
    suit = lambda c: cego.CARDS[c]["suit"]
    if state["trick"]:
        led = suit(state["trick"][0]["card"])
        allowed = ([c for c in hand if suit(c) == led] or [c for c in hand if suit(c) == "trumpf"] or hand)
    else:
        laid = [c for c in state["shown"] if c in hand and seat == contract["declarer"]]
        allowed = laid or hand
    if contract["ulti"] and seat == contract["declarer"] and len(allowed) > 1:
        allowed = [c for c in allowed if c != IDS["Geiss"] + contract["ulti"] - 1]
    assert sorted(a["card"] for a in cego.legal_actions(state)) == sorted(allowed)
    assert card in allowed


def test_16_random_bidding_covers_and_scores_every_kind():
    rng, seen = random.Random(1616), set()
    for seed in range(3000):
        state = cego.new_game(seed, dealer=seed % 4)
        eagerness = (0, 0.5, 0.9)[seed % 3]  # from never raising to the top of the ladder
        while state["phase"] != "done":
            action = random_bidder(cego.view_for(state, state["to_move"]), rng, eagerness)
            if state["phase"] == "play":
                assert_card_rules(state, action["card"])
            state, _ = cego.apply(state, action)
        cards = state["pile"] + state["leger"] + [p["card"] for t in state["tricks"] for p in t["cards"]]
        assert sorted(cards) == list(range(1, 55))
        assert state["result"]["payments"] == expected_payments(state), (seed, state["contract"])
        seen.add(state["contract"]["id"])
        if state["contract"]["gegensolo"]:
            seen.add("gegensolo")
    assert seen == KINDS


def test_17_bot_quality():
    rng = random.Random(17)
    smart_total, said = 0, set()
    for seed in range(400):
        smart = seed % 4
        state = cego.new_game(seed, dealer=(seed // 4) % 4)
        while state["phase"] != "done":
            seat = state["to_move"]
            bot = smart_bot if seat == smart else random_bot
            action = bot.choose(cego.view_for(state, seat), rng)
            if seat == smart:
                said.add(action["type"])
            state, _ = cego.apply(state, action)
        smart_total += state["result"]["payments"][smart]
    assert smart_total / 400 > 20, smart_total
    assert {"hoeher", "solo", "fort"} <= said
