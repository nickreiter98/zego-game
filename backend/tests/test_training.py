"""Acceptance examples of specs/training/spec.md, slices 3 and 4. Numbers are those of the spec."""
import copy

import pytest
from fastapi.testclient import TestClient

from app.cego import CARDS
from app.games import service as games
from app.main import app

client = TestClient(app)
ID = {c["name"]: i for i, c in CARDS.items()}


def ids(*names):
    return [ID[n] for n in names]


def start(exercise):
    response = client.post("/api/training", json={"exercise": exercise})
    assert response.status_code == 200
    return response.json()


def send(state, type, **move):
    return client.post(f"/api/training/{state['id']}/actions",
                       json={"version": state["version"], "type": type, **move})


def read(state):
    return client.get(f"/api/training/{state['id']}").json()


def ok(response):
    assert response.status_code == 200, response.text
    return response.json()


def refused(state, say, type, **move):
    """The move is answered with Resi's words and changes nothing."""
    before = read(state)
    response = send(state, type, **move)
    assert response.status_code == 422
    assert say in response.json()["detail"]
    assert read(state) == before


TRICKS = [
    (["Herz-Hanor", "Herz-02", "Herz-Bue"], ["Herz-03", "Truck05", "Kreuz-Dame", "Pig-09"], ["Herz-03"],
     "Herz liegt, also Herz."),
    (["Kreuz-Hanor", "Kreuz-08", "Kreuz-Dame"], ["Truck03", "Herz-Dame", "Pig-10", "Karo-01"], ["Truck03"],
     "Kein Kreuz? Dann muss ein Trumpf her."),
    (["Truck10", "Truck15", "Truck04"], ["Truck02", "Truck19", "Herz-Hanor", "Kreuz-09"], ["Truck02", "Truck19"],
     "Trumpf liegt, also Trumpf."),
]


@pytest.mark.parametrize("last", ["Truck02", "Truck19"])
def test_10_three_tricks_only_allowed_cards_count(last):
    state = start("stich")
    for step, (table, hand, allowed, why) in enumerate(TRICKS, 1):
        view = state["view"]
        assert [(p["seat"], p["card"]) for p in view["trick"]] == list(zip([1, 2, 3], ids(*table)))
        assert sorted(view["hand"]) == sorted(ids(*hand))
        assert view["to_move"] == 0
        assert state["lesson"] == {**state["lesson"], "step": step, "steps": 3, "done": False, "expected": None}
        for name in hand:
            if name not in allowed:
                refused(state, why, "karte", card=ID[name])
        card = ID[last] if step == 3 else ID[allowed[0]]
        state = ok(send(state, "karte", card=card))
        assert [e["type"] for e in state["events"]] == ["karte", "trick"]
    assert state["lesson"]["done"] and "Beides geht." in state["lesson"]["say"]
    assert state["view"]["legal_actions"] == []


KEEP = ids("Truck20", "Truck14")


def test_11_leger_keep_the_two_highest_trumps_and_discard_the_heart_queen():
    state = start("leger")
    assert state["view"]["phase"] == "keep" and len(state["view"]["hand"]) == 11
    state = ok(send(state, "behalten", cards=KEEP[::-1], shown=[]))
    assert state["view"]["phase"] == "discard" and len(state["view"]["hand"]) == 12
    state = ok(send(state, "druecken", card=ID["Herz-Dame"]))
    assert state["lesson"]["done"] and state["version"] == 2
    assert state["view"]["legal_actions"] == [] and ID["Herz-Dame"] not in state["view"]["hand"]


def test_12_leger_every_other_choice_is_explained():
    state = start("leger")
    hand = state["view"]["hand"]
    refused(state, "Den König zählst du auch", "behalten", cards=ids("Truck20", "Herz-Hanor"))
    refused(state, "Behalt deine höchsten Trümpfe", "behalten", cards=ids("Truck20", "Truck03"))
    assert ID["Truck03"] in hand
    state = ok(send(state, "behalten", cards=KEEP))
    for card in state["view"]["hand"]:
        if card == ID["Herz-Dame"]:
            continue
        if CARDS[card]["suit"] == "trumpf":
            say = "Trümpfe drückt man nicht"
        elif CARDS[card]["suit"] == "Kreuz":
            say = "Danach hast du immer noch Kreuz"
        else:
            say = "die Dame bringt mehr Punkte in Sicherheit"
        refused(state, say, "druecken", card=card)


def error(response, status, detail):
    assert (response.status_code, response.json()["detail"]) == (status, detail)


def test_15_errors_leave_the_exercise_as_it_was():
    error(client.post("/api/training", json={"exercise": "nix"}), 404, "Übung nicht gefunden")
    error(client.get("/api/training/nix"), 404, "Übung nicht gefunden")
    error(send({"id": "nix", "version": 0}, "karte", card=1), 404, "Übung nicht gefunden")
    state = start("leger")
    error(send({**state, "version": 7}, "behalten", cards=KEEP), 409, "Veralteter Stand")
    error(send(state, "karte", card=1), 422, "Ungültiger Zug")
    error(send(state, "behalten", cards=[1, 2]), 422, "Ungültiger Zug")
    assert read(state)["view"] == state["view"]
    done = ok(send(ok(send(state, "behalten", cards=KEEP)), "druecken", card=ID["Herz-Dame"]))
    error(send(done, "druecken", card=ID["Karo-04"]), 422, "Die Übung ist schon geschafft")
    assert read(done)["version"] == done["version"]


def test_15_each_exercise_has_its_own_state():
    one, two = start("leger"), start("leger")
    ok(send(one, "behalten", cards=KEEP))
    assert read(two)["version"] == 0 and one["id"] != two["id"]


MOMENTS = {1: "Fang oben an", 4: "Kein Herz mehr", 7: "Zähl mit", 9: "Den holst du dir"}


def test_13_guided_round_every_turn_has_one_expected_card_and_resi_explains_five_moments():
    state = start("runde")
    assert state["view"]["phase"] == "play" and state["view"]["declarer"] == 0 and state["view"]["to_move"] == 0
    assert sorted(state["view"]["hand"]) == sorted(ids(
        "Truck20", "Truck14", "Gstiess", "Truck17", "Truck16", "Truck09", "Truck06", "Kreuz-Hanor", "Kreuz-07",
        "Pig-Bue", "Karo-04"))
    events = []
    for step in range(1, 12):
        lesson, view = state["lesson"], state["view"]
        assert (lesson["step"], lesson["steps"], lesson["done"]) == (step, 11, False)
        if step in MOMENTS:
            assert MOMENTS[step] in lesson["say"]
        card = lesson["expected"]["card"]
        assert lesson["expected"] in view["legal_actions"]
        other = next((c for c in view["hand"] if c != card), None)
        if other:
            refused(state, "markierte Karte", "karte", card=other)
        led = view["trick"] and CARDS[view["trick"][0]["card"]]["suit"]
        if step == 4:  # Herz is led, you have none and trump
            assert led == "Herz" and CARDS[card]["suit"] == "trumpf"
            assert not any(CARDS[c]["suit"] == "Herz" for c in view["hand"])
        if step == 7:  # the numbers Resi counts are the real ones
            mine = [p for e in _tricks(events) if e["seat"] == 0 for p in e["cards"]]
            pile = ids("Truck03", "Herz-Hanor", "Herz-03", "Kreuz-10", "Kreuz-08", "Pig-09", "Pig-07", "Karo-02",
                       "Karo-03", "Herz-Dame")
            have = int(sum(CARDS[c]["points"] for c in mine + pile))
            assert f"{have} Punkte" in lesson["say"] and f"{40 - have} fehlen" in lesson["say"]
        if step == 9:  # a king lies in the trick and you take it
            assert ID["Pig-Hanor"] in [p["card"] for p in view["trick"]]
        state = ok(send(state, "karte", card=card))
        events += state["events"]
        if step == 9:
            assert next(e for e in state["events"] if e["type"] == "trick")["seat"] == 0
    lesson, view = state["lesson"], state["view"]
    assert lesson["done"] and lesson["expected"] is None and "schmier" in lesson["say"]
    assert view["phase"] == "lesson_done" and view["legal_actions"] == []
    assert view["result"]["won"] and view["result"]["declarer_points"] >= 40
    assert view["totals"] == view["result"]["payments"]
    assert len(_tricks(events)) == 11


def _tricks(events):
    """The finished tricks with their cards and winner."""
    tricks, cards = [], []
    for event in events:
        if event["type"] == "karte":
            cards.append(event["card"])
        elif event["type"] == "trick":
            tricks.append({"seat": event["seat"], "cards": cards})
            cards = []
    return tricks


def hint(game_id):
    return client.get(f"/api/games/{game_id}/hint")


def test_14_the_hint_is_a_legal_move_in_every_situation_and_changes_nothing():
    state = ok(client.post("/api/games", json={}))
    url, phases = f"/api/games/{state['id']}", set()
    while state["view"]["phase"] != "done":
        before = copy.deepcopy(games._games[state["id"]])
        action = ok(hint(state["id"]))["action"]
        assert action in state["view"]["legal_actions"]
        assert ok(hint(state["id"]))["action"] == action
        assert games._games[state["id"]] == before
        phases.add(state["view"]["phase"])
        state = ok(client.post(f"{url}/actions", json={"version": state["version"], **action}))
    assert "play" in phases
    error(hint(state["id"]), 422, "Du bist nicht am Zug")


def test_15_a_hint_without_your_own_turn():
    error(hint("nix"), 404, "Spiel nicht gefunden")
    state = ok(client.post("/api/games", json={}))
    match = games._games[state["id"]]["match"]
    match["state"]["to_move"] = 1
    before = copy.deepcopy(match)
    error(hint(state["id"]), 422, "Du bist nicht am Zug")
    assert match == before
