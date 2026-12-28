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
