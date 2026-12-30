"""What is left of finished games: each player's history and the public ranking."""
import json

from . import rotate
from .service import FORMER, seat_names

MIN_ROUNDS = 24  # to be ranked
MIN_PEOPLE = 2   # a game against bots only does not count
HISTORY_LENGTH = 50


def _games(db, user_id=None):
    """Finished games, newest first; those of one player, or those that count for the ranking."""
    where, values = "status = 'finished'", []
    if user_id is None:
        where += " AND (SELECT COUNT(*) FROM seats WHERE seats.code = tables.code) >= ?"
        values = [MIN_PEOPLE]
    else:
        where += " AND code IN (SELECT code FROM seats WHERE user_id = ?) ORDER BY finished_at DESC LIMIT ?"
        values = [user_id, HISTORY_LENGTH]
    for game in db.execute(f"SELECT code, finished_at, rounds FROM tables WHERE {where}", values).fetchall():
        people = db.execute("SELECT seat, user_id, username, blocked FROM seats LEFT JOIN users "
                            "ON users.id = seats.user_id WHERE code = ?", (game["code"],)).fetchall()
        rounds = [{"round": r["round"], "contract": r["contract"], "declarer": r["declarer"],
                   "payments": json.loads(r["payments"])}
                  for r in db.execute("SELECT * FROM results WHERE code = ? ORDER BY round", (game["code"],))]
        totals = [sum(r["payments"][seat] for r in rounds) for seat in range(4)]
        yield game, people, rounds, totals


def _place(totals, seat):
    """Equal totals share the place."""
    return 1 + sum(t > totals[seat] for t in totals)


def history(database, user_id):
    """The player's finished games, each told from their seat."""
    found = []
    with database.transaction() as db:
        for game, people, rounds, totals in _games(db, user_id):
            me = next(p["seat"] for p in people if p["user_id"] == user_id)
            names = rotate.row(seat_names({p["seat"]: p["username"] or FORMER for p in people}), me)
            names[0] = "Du"
            found.append({
                "code": game["code"], "finished_at": game["finished_at"], "rounds": game["rounds"],
                "names": names, "totals": rotate.row(totals, me), "place": _place(totals, me),
                "history": [{**r, "declarer": (r["declarer"] - me) % 4, "payments": rotate.row(r["payments"], me)}
                            for r in rounds]})
    return found


def ranking(database):
    """Ranked by points per round, so that short and long games weigh alike."""
    players = {}
    with database.transaction() as db:
        for _, people, rounds, totals in _games(db):
            for person in people:
                if person["user_id"] is None or person["blocked"]:
                    continue
                entry = players.setdefault(person["user_id"], {
                    "name": person["username"], "games": 0, "wins": 0, "rounds": 0, "points": 0})
                entry["games"] += 1
                entry["wins"] += _place(totals, person["seat"]) == 1
                entry["rounds"] += len(rounds)
                entry["points"] += totals[person["seat"]]
    ranked = [{**p, "average": p["points"] / p["rounds"]} for p in players.values() if p["rounds"] >= MIN_ROUNDS]
    ranked.sort(key=lambda p: (-p["average"], p["name"].casefold()))
    for entry in ranked:
        entry["place"] = 1 + sum(p["average"] > entry["average"] for p in ranked)
        entry["average"] = round(entry["average"], 1)
    return {"min_rounds": MIN_ROUNDS, "players": ranked[:100]}
