"""Acceptance examples of specs/training/spec.md, slice 3. Numbers are those of the spec."""
import pytest
from fastapi.testclient import TestClient

from app.cego import CARDS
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
