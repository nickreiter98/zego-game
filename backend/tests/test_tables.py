"""Stage 3 of specs/multiplayer: playing each other. The clock is the test's."""
import json
import random

import pytest

from app.bots import random_bot, smart_bot
from app.cego import match as matches
from app.tables import records, rotate, service

from test_accounts import FORM, PASSWORD, Server


class Player:
    """A signed-in browser."""

    def __init__(self, server, name):
        from fastapi.testclient import TestClient

        self.server, self.name = server, name
        server.accounts.registrations._hits.clear()
        form = {**FORM, "username": name, "email": f"{name.lower()}@example.com"}
        assert server.post("auth/register", form).status_code == 202
        assert server.post("auth/verify", {"token": server.mail.token()}).status_code == 204
        self.client = TestClient(server.app)
        assert self.post("auth/login", {"login": name, "password": PASSWORD}).status_code == 200

    def post(self, path, body=None):
        return self.client.post(f"/api/{path}", json=body or {})

    def get(self, path):
        return self.client.get(f"/api/{path}")

    def table(self, code):
        response = self.get(f"tables/{code}")
        assert response.status_code == 200, response.text
        return response.json()


class Room(Server):
    def __init__(self, tmp_path):
        super().__init__(tmp_path)
        self.tables = self.app.state.tables
        self.tables.clock = lambda: self.now
        self.app.state.stream_seconds = 0  # one update, then the stream ends

    def pass_time(self, seconds, *present):
        """Moves the clock in steps, with the given players showing signs of life."""
        for _ in range(int(seconds)):
            self.now += 1
            for player, code in present:
                self.tables.seen(self.user_id(player), code)
            self.tables.tick()

    def user_id(self, player):
        with self.accounts.database.transaction() as db:
            return db.execute("SELECT id FROM users WHERE username = ?", (player.name,)).fetchone()[0]

    def started(self, *names, rounds=4):
        players = [Player(self, name) for name in names]
        code = players[0].post("tables", {"rounds": rounds}).json()["code"]
        for player in players[1:]:
            assert player.post(f"tables/{code}/join").status_code == 200
        assert players[0].post(f"tables/{code}/start").status_code == 204
        return code, players


@pytest.fixture
def room(tmp_path):
    return Room(tmp_path)


def turn(code, players):
    """The player whose turn it is, with their view; None between rounds and after the end."""
    for player in players:
        seen = player.table(code)
        if seen["view"]["legal_actions"]:
            return player, seen
    return None, players[0].table(code)


def play_round(code, players, rng=random.Random(1)):
    while True:
        player, seen = turn(code, players)
        if not player:
            return seen
        action = rng.choice(seen["view"]["legal_actions"])
        response = player.post(f"tables/{code}/actions", {"version": seen["version"], **action})
        assert response.status_code == 200, response.text


def test_lobby_create_join_and_start(room):
    anna, bert = Player(room, "Anna"), Player(room, "Bert")
    code = anna.post("tables", {"rounds": 8}).json()["code"]
    assert bert.get("tables").json() == {"mine": None, "open": [
        {"code": code, "rounds": 8, "players": ["Anna"], "free": 3}]}
    joined = bert.post(f"tables/{code}/join").json()
    assert joined["players"] == ["Anna", None, "Bert", None] and joined["me"] == 2 and not joined["creator"]
    assert bert.post(f"tables/{code}/join").status_code == 200  # again: nothing happens
    assert bert.post(f"tables/{code}/start").status_code == 403
    assert anna.get(f"tables/{code}").status_code == 409  # not started
    assert anna.post(f"tables/{code}/start").status_code == 204
    assert anna.post(f"tables/{code}/start").status_code == 409
    assert anna.get("tables").json() == {"mine": code, "open": []}
    assert anna.table(code)["names"] == ["Du", "Resi", "Bert", "Bärbel"]
    assert bert.table(code)["names"] == ["Du", "Bärbel", "Anna", "Resi"]
    assert anna.table(code)["view"]["rounds"] == 8


def test_private_tables_are_not_listed_but_open_by_link(room):
    anna, bert = Player(room, "Anna"), Player(room, "Bert")
    code = anna.post("tables", {"private": True}).json()["code"]
    assert bert.get("tables").json()["open"] == []
    assert bert.get(f"tables/{code}/room").json()["players"][0] == "Anna"
    assert bert.post(f"tables/{code}/join").status_code == 200


def test_only_members_and_only_one_table(room):
    anna, bert, carl = Player(room, "Anna"), Player(room, "Bert"), Player(room, "Carl")
    code = anna.post("tables").json()["code"]
    assert anna.post("tables").status_code == 409
    other = bert.post("tables").json()["code"]
    assert bert.post(f"tables/{code}/join").status_code == 409
    anna.post(f"tables/{code}/start")
    assert carl.get(f"tables/{code}").status_code == 403
    assert carl.get(f"tables/{code}/stream").status_code == 403
    assert carl.post(f"tables/{code}/actions", {"version": 0, "type": "fort"}).status_code == 403
    assert carl.post(f"tables/{code}/join").status_code == 409
    assert carl.get("tables/unbekannt/room").status_code == 404
    assert anna.post("tables", {"rounds": 5}).status_code in (409, 422)
    assert carl.post("tables", {"rounds": 5}).status_code == 422
    assert room.client.get("/api/tables").status_code == 401
    assert room.client.get(f"/api/tables/{code}").status_code == 401
    assert bert.client.post(f"/api/tables/{other}/start", content="{}",
                            headers={"Content-Type": "text/plain"}).status_code == 415


def test_leaving_the_waiting_room(room):
    anna, bert = Player(room, "Anna"), Player(room, "Bert")
    code = anna.post("tables").json()["code"]
    bert.post(f"tables/{code}/join")
    assert anna.post(f"tables/{code}/leave").status_code == 204
    assert bert.get(f"tables/{code}/room").json()["creator"]  # the next one may start
    assert bert.post(f"tables/{code}/leave").status_code == 204
    assert bert.get(f"tables/{code}/room").status_code == 404
    assert room.count("tables") == room.count("seats") == 0


def test_no_view_shows_another_hand(room):
    code, players = room.started("Anna", "Bert", "Carl", "Dora")
    views = [p.table(code) for p in players]
    hands = [set(v["view"]["hand"]) for v in views]
    assert all(len(h) == 11 for h in hands) and len(set().union(*hands)) == 44
    for mine, seen in enumerate(views):
        text = json.dumps(seen["view"]["hand_sizes"])
        assert text == "[11, 11, 11, 11]" and seen["view"]["seat"] == 0
        assert seen["names"][0] == "Du" and "seed" not in json.dumps(seen)
    # seats sit the same way round for everybody
    anna_sees, bert_sees = views[0]["names"], views[1]["names"]
    assert anna_sees[anna_sees.index("Bert")] == "Bert" and bert_sees[(0 - anna_sees.index("Bert")) % 4] == "Anna"


def test_turns_and_old_versions(room):
    code, players = room.started("Anna", "Bert")
    player, seen = turn(code, players)
    other = players[1 - players.index(player)]
    action = seen["view"]["legal_actions"][0]
    assert other.post(f"tables/{code}/actions", {"version": seen["version"], **action}).status_code == 422
    assert player.post(f"tables/{code}/actions", {"version": seen["version"] + 1, **action}).status_code == 409
    assert player.post(f"tables/{code}/actions", {"version": seen["version"], "type": "karte",
                                                 "card": 1}).status_code == 422
    answer = player.post(f"tables/{code}/actions", {"version": seen["version"], **action}).json()
    assert answer["version"] > seen["version"]
    assert answer["log"][0]["events"][0]["seat"] == 0  # my own move, told from my seat
    theirs = other.get(f"tables/{code}").json()
    assert theirs["log"][-1]["events"][0]["seat"] == theirs["names"].index(player.name)


def test_whole_game_with_two_people(room):
    code, players = room.started("Anna", "Bert", rounds=4)
    for number in range(1, 5):
        seen = play_round(code, players)
        assert seen["view"]["round"] == number and seen["view"]["phase"] == "done"
        anna, bert = (p.table(code)["view"] for p in players)
        between = players[0].table(code)["names"].index("Bert")
        assert anna["totals"] == rotate.row(bert["totals"], (-between) % 4) and sum(anna["totals"]) == 0
        if number < 4:
            version = seen["version"]
            assert players[0].post(f"tables/{code}/rounds", {"version": version}).json()["ready"][0]
            assert players[0].table(code)["view"]["round"] == number  # waits for Bert
            assert players[1].post(f"tables/{code}/rounds", {"version": version}).status_code == 200
            assert players[0].table(code)["view"]["round"] == number + 1
            assert players[1].post(f"tables/{code}/rounds", {"version": version}).status_code == 409
    final = players[0].table(code)
    assert final["view"]["game_over"] and final["status"] == "finished"
    assert room.count("results") == 4
    assert players[0].get("tables").json()["mine"] is None  # free for the next game


def test_next_round_starts_by_itself(room):
    code, players = room.started("Anna", "Bert")
    seen = play_round(code, players)
    present = [(p, code) for p in players]
    room.pass_time(service.NEXT_ROUND_SECONDS - 2, *present)
    assert players[0].table(code)["view"]["round"] == seen["view"]["round"]
    room.pass_time(3, *present)
    assert players[0].table(code)["view"]["round"] == seen["view"]["round"] + 1


def test_a_bot_moves_for_a_slow_or_absent_player(room):
    code, players = room.started("Anna", "Bert")
    player, seen = turn(code, players)
    other = players[1 - players.index(player)]
    room.pass_time(service.TURN_SECONDS - 2, (player, code), (other, code))
    assert player.table(code)["version"] == seen["version"]  # present: a full minute
    room.pass_time(3, (player, code), (other, code))
    assert player.table(code)["version"] > seen["version"]

    player, seen = turn(code, players)
    other = players[1 - players.index(player)]
    room.pass_time(service.AWAY_AFTER_SECONDS + 1, (other, code))
    late = other.table(code)
    assert late["version"] > seen["version"]  # gone quiet: no minute for them
    assert late["away"][late["names"].index(player.name)]
    room.tables.seen(room.user_id(player), code)
    room.pass_time(1, (player, code), (other, code))
    assert not any(other.table(code)["away"])  # back again


def test_nobody_there_pauses_and_then_aborts(room):
    code, players = room.started("Anna", "Bert")
    version = players[0].table(code)["version"]
    room.pass_time(20 * 60)
    assert room.tables.tables[code].version == version  # no game played to the end by bots
    room.pass_time(11 * 60)
    assert room.tables.tables[code].status == "aborted"


def test_back_after_a_pause_you_have_your_time(room):
    code, players = room.started("Anna", "Bert")
    player, seen = turn(code, players)
    room.pass_time(5 * 60)
    room.pass_time(service.AWAY_TURN_SECONDS, (player, code))
    assert player.table(code)["version"] == seen["version"]


def test_leaving_a_running_game(room):
    code, players = room.started("Anna", "Bert")
    player, seen = turn(code, players)
    other = players[1 - players.index(player)]
    assert player.post(f"tables/{code}/leave").status_code == 204
    after = other.table(code)
    assert after["version"] > seen["version"] and after["away"][after["names"].index(player.name)]
    assert player.get(f"tables/{code}").status_code == 403
    assert player.post("tables").status_code == 200  # free again
    assert other.post(f"tables/{code}/leave").status_code == 204
    assert room.tables.tables[code].status == "aborted"


def test_a_deleted_account_leaves_a_bot_behind(room):
    code, players = room.started("Anna", "Bert")
    anna, bert = players
    assert bert.client.request("DELETE", "/api/me", json={"password": PASSWORD}).status_code == 204
    seen = anna.table(code)
    assert service.FORMER in seen["names"] and seen["away"][seen["names"].index(service.FORMER)]
    play_round(code, [anna])


def test_games_survive_a_restart(room, tmp_path):
    code, players = room.started("Anna", "Bert")
    play_round(code, players)
    before = [p.table(code) for p in players]
    again = service.Tables(room.accounts.database, clock=lambda: room.now)
    room.app.state.tables = room.tables = again
    after = [p.table(code) for p in players]
    for old, new in zip(before, after):
        assert new["view"] == old["view"] and new["version"] == old["version"] and new["names"] == old["names"]
    players[0].post(f"tables/{code}/rounds", {"version": after[0]["version"]})
    players[1].post(f"tables/{code}/rounds", {"version": after[0]["version"]})
    play_round(code, players)


def test_a_table_that_cannot_be_restored_does_not_break_the_others(room):
    code, players = room.started("Anna", "Bert")
    player, seen = turn(code, players)
    player.post(f"tables/{code}/actions", {"version": seen["version"], **seen["view"]["legal_actions"][0]})
    other = Player(room, "Carl")
    fine = other.post("tables").json()["code"]
    with room.accounts.database.transaction() as db:  # as if the rules had changed since this move
        db.execute("UPDATE moves SET action = ? WHERE code = ? AND no = 0", ('{"type": "gibtsnicht"}', code))
    room.app.state.tables = room.tables = service.Tables(room.accounts.database, clock=lambda: room.now)
    assert other.get(f"tables/{fine}/room").status_code == 200
    assert players[0].get(f"tables/{code}").status_code == 404
    assert players[0].post("tables").status_code == 200  # not stuck at the broken one


def test_account_deleted_right_after_a_restart_frees_the_seat(room):
    anna, bert = Player(room, "Anna"), Player(room, "Bert")
    code = anna.post("tables").json()["code"]
    bert.post(f"tables/{code}/join")
    room.app.state.tables = room.tables = service.Tables(room.accounts.database, clock=lambda: room.now)
    assert anna.client.request("DELETE", "/api/me", json={"password": PASSWORD}).status_code == 204
    seen = bert.get(f"tables/{code}/room").json()
    assert seen["players"] == [None, None, "Bert", None] and seen["creator"]


def test_stream_sends_the_view_of_this_seat(room):
    code, players = room.started("Anna", "Bert")
    bert = players[1]
    response = bert.get(f"tables/{code}/stream")
    assert response.headers["content-type"].startswith("text/event-stream")
    first, data = response.text.split("\n")[:2]
    seen = json.loads(data.removeprefix("data: "))
    assert first == f"id: {seen['version']}" and seen["names"][0] == "Du"
    assert seen["view"] == bert.table(code)["view"]
    # a browser that reconnects says what it has seen
    again = bert.client.get(f"/api/tables/{code}/stream", headers={"Last-Event-ID": str(seen["version"])})
    assert json.loads(again.text.split("\n")[1].removeprefix("data: "))["log"] == []


def test_empty_waiting_tables_go(room):
    anna = Player(room, "Anna")
    code = anna.post("tables").json()["code"]
    room.pass_time(service.ABANDON_SECONDS + 1)
    assert anna.get(f"tables/{code}/room").status_code == 404
    assert anna.post("tables").status_code == 200


def test_rotation_turns_every_seat_field():
    """Play games through and compare each turned view with the original, field by field."""
    rng, seats_seen = random.Random(3), set()
    for seed in range(40):
        match = matches.new_match(seed, 4)
        while not matches.game_over(match):
            if match["state"]["phase"] == "done":
                match = matches.next_round(match)
            seat = match["state"]["to_move"]
            bot = smart_bot if seed % 2 else random_bot
            seen = matches.view_for(match, seat)
            legal = {a["type"]: a for a in seen["legal_actions"]}
            if "raeuber" in legal:
                action = legal["raeuber"]
            elif "fort" in legal and rng.random() < 0.8:  # or nearly every round is a special game
                action = legal["fort"]
            else:
                action = bot.choose(seen, rng)
            match, events = matches.apply(match, action)
            me = rng.randrange(1, 4)
            original = matches.view_for(match, me)
            turned = rotate.view(original, me)
            assert turned["seat"] == 0 and turned["hand"] == original["hand"]
            assert turned["hand_sizes"][0] == len(original["hand"])
            # turning back gives the original: nothing was forgotten or turned twice
            back = rotate.view(turned, (-me) % 4)
            normal = dict(original)
            if normal["bidding"]:
                normal["bidding"] = {**normal["bidding"], "said": {int(k): v for k, v in
                                                                   normal["bidding"]["said"].items()}}
            assert back == normal
            for e in events:
                assert rotate.event(rotate.event(e, me), (-me) % 4) == e
            seats_seen |= _seat_paths(original)
    # the games reached the rarer fields too
    assert {"open_hand", "losers", "points_by_seat", "bidding", "last_trick"} <= seats_seen


def _seat_paths(view):
    found = {name for name in ("open_hand", "bidding", "last_trick") if view[name]}
    if view["result"]:
        found |= {name for name in ("losers", "points_by_seat") if name in view["result"]}
    return found


# --- stage 4: history and ranking ---


def finish(room, code, players):
    """Plays the game to its end."""
    while True:
        seen = play_round(code, players)
        if seen["view"]["game_over"]:
            return seen
        for player in players:
            player.post(f"tables/{code}/rounds", {"version": seen["version"]})


def test_history_tells_each_player_their_own_game(room):
    code, players = room.started("Anna", "Bert")
    anna, bert = players
    assert anna.get("history").json() == []  # a running game is not history yet
    finish(room, code, players)
    [mine] = anna.get("history").json()
    [theirs] = bert.get("history").json()
    assert mine["code"] == code and mine["rounds"] == 4 and len(mine["history"]) == 4
    assert mine["names"] == ["Du", "Resi", "Bert", "Bärbel"] and theirs["names"] == ["Du", "Bärbel", "Anna", "Resi"]
    assert mine["totals"] == anna.table(code)["view"]["totals"] and sum(mine["totals"]) == 0
    assert theirs["totals"] == rotate.row(mine["totals"], 2)
    assert mine["history"] == anna.table(code)["view"]["history"]
    assert mine["place"] == 1 + sum(t > mine["totals"][0] for t in mine["totals"])
    assert Player(room, "Carl").get("history").json() == []
    assert room.client.get("/api/history").status_code == 401


def seed_game(room, seats, per_round, rounds=12, status="finished"):
    """A game straight into the database: seats {seat: player}, the same payments every round."""
    number = room.count("tables")
    code = f"g{number}"
    with room.accounts.database.transaction() as db:
        db.execute("INSERT INTO tables VALUES (?, NULL, 0, ?, ?, '1', 0, ?)", (code, rounds, status, number))
        for seat, player in seats.items():
            db.execute("INSERT INTO seats (code, seat, user_id) SELECT ?, ?, id FROM users WHERE username = ?",
                       (code, seat, player.name))
        for number in range(1, rounds + 1):
            db.execute("INSERT INTO results VALUES (?, ?, 'Cego', 0, ?)", (code, number, json.dumps(per_round)))


def test_ranking_counts_points_per_round_of_games_between_people(room):
    anna, bert, carl = Player(room, "Anna"), Player(room, "Bert"), Player(room, "Carl")
    seed_game(room, {0: anna, 2: bert}, [30, -10, -10, -10])
    seed_game(room, {0: anna, 2: bert}, [-10, -10, 30, -10])
    seed_game(room, {0: carl}, [30, -10, -10, -10], rounds=12)  # alone against bots: does not count
    seed_game(room, {0: carl, 1: anna}, [30, -10, -10, -10], status="aborted")
    answer = room.client.get("/api/ranking").json()  # public
    assert answer["min_rounds"] == 24
    assert answer["players"] == [
        {"name": "Anna", "games": 2, "wins": 1, "rounds": 24, "points": 240, "average": 10.0, "place": 1},
        {"name": "Bert", "games": 2, "wins": 1, "rounds": 24, "points": 240, "average": 10.0, "place": 1}]
    assert "email" not in json.dumps(answer) and "example.com" not in json.dumps(answer)


def test_ranking_needs_24_rounds_and_drops_deleted_and_blocked(room):
    anna, bert = Player(room, "Anna"), Player(room, "Bert")
    seed_game(room, {0: anna, 1: bert}, [30, -10, -10, -10])
    assert records.ranking(room.accounts.database)["players"] == []
    seed_game(room, {0: anna, 1: bert}, [30, -10, -10, -10])
    assert [p["name"] for p in records.ranking(room.accounts.database)["players"]] == ["Anna", "Bert"]
    room.accounts.block("Bert")
    assert [p["name"] for p in records.ranking(room.accounts.database)["players"]] == ["Anna"]
    anna.client.request("DELETE", "/api/me", json={"password": PASSWORD})
    assert records.ranking(room.accounts.database)["players"] == []
    # the games stay, without the name
    with room.accounts.database.transaction() as db:
        user_id = db.execute("SELECT id FROM users WHERE username = 'Bert'").fetchone()[0]
    assert records.history(room.accounts.database, user_id)[0]["names"][3] == service.FORMER


def test_leaving_does_not_escape_the_result(room):
    code, players = room.started("Anna", "Bert")
    anna, bert = players
    assert bert.post(f"tables/{code}/leave").status_code == 204
    finish(room, code, [anna])
    [left] = bert.get("history").json()
    assert left["code"] == code and left["names"][0] == "Du"
