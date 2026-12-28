import random

from fastapi.testclient import TestClient

from app import cego
from app.main import app


def test_random_games_end_and_keep_all_cards():
    for seed in range(500):
        rng, state = random.Random(seed), cego.new_game(seed)
        while state["phase"] != "done":
            state, _ = cego.apply(state, rng.choice(cego.legal_actions(state)))
        cards = state["pile"] + state["leger"] + [p["card"] for t in state["tricks"] for p in t["cards"]]
        assert sorted(cards) == list(range(1, 55))


def test_api_full_game_without_foreign_cards():
    client = TestClient(app)
    for _ in range(30):
        game = client.post("/api/games").json()
        url = f"/api/games/{game['id']}/actions"
        while game["view"]["phase"] != "done":
            view = game["view"]
            assert set(view) >= {"hand", "legal_actions"} and "hands" not in view and "leger" not in view
            action = random.choice(view["legal_actions"])
            game = client.post(url, json={"version": game["version"], **action}).json()
    assert client.post(url, json={"version": 0, "type": "fort"}).status_code == 409
    assert client.post(url, json={"version": game["version"], "type": "fort"}).status_code == 422


ORDERED = ["Gstiess", "Truck07", "Kreuz-Hanor", "Kreuz-07", "Herz-01", "Herz-04"]


def test_hand_order_after_taking_the_leger():
    ids = {card["name"]: i for i, card in cego.CARDS.items()}
    given = [ids[n] for n in ["Truck07", "Gstiess", "Herz-04", "Herz-01", "Kreuz-07", "Kreuz-Hanor"]]
    state = cego.new_game(0)
    state.update(phase="keep", to_move=0, declarer=0, contract="Cego")
    state["hands"][0], state["leger"] = given[:2], given[2:]
    state, _ = cego.apply(state, {"type": "behalten", "cards": given[:2]})
    assert [cego.CARDS[c]["name"] for c in state["hands"][0]] == ORDERED


def test_dealt_hands_are_sorted_by_suit_and_strength():
    order = ["trumpf", "Kreuz", "Pig", "Herz", "Karo"]
    for seed in range(50):
        for hand in cego.new_game(seed)["hands"]:
            cards = [cego.CARDS[c] for c in hand]
            assert cards == sorted(cards, key=lambda c: (order.index(c["suit"]), -c["strength"]))
