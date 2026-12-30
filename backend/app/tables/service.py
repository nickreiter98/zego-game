"""Running tables live in memory and are written through to the database, move by move.

A table's version is the number of its recorded moves, so it survives a restart: the game is rebuilt
from the secret seed and the moves.
"""
import json
import logging
import random
import secrets
import threading
import time

from ..bots import smart_bot
from ..cego import match as matches
from . import rotate

BOT_NAMES = ("Resi", "Bärbel", "Xaver")
FORMER = "Ehemaliger Spieler"  # the account is deleted
ROUND_CHOICES = (4, 8, 12)
SEAT_ORDER = (0, 2, 1, 3)  # two people sit opposite each other
TURN_SECONDS = 60
AWAY_TURN_SECONDS = 10
AWAY_AFTER_SECONDS = 10  # without a sign of life
NEXT_ROUND_SECONDS = 30
ABANDON_SECONDS = 30 * 60
KEEP_SECONDS = 3600  # a finished table stays visible
LOG_LENGTH = 50
NEXT_ROUND = {"type": "next_round"}


class NotFound(Exception):
    pass


class Forbidden(Exception):
    pass


class Conflict(Exception):
    pass


def seat_names(people):
    """The names of all four seats from those of the people: {seat: name}. The bots fill the rest in order."""
    bots = iter(BOT_NAMES)
    return [people[n] if n in people else next(bots) for n in range(4)]


class Seat:
    def __init__(self, user_id, name, now, gone=False):
        self.user_id, self.name, self.seen, self.gone = user_id, name, now, gone


class Table:
    def __init__(self, code, creator_id, private, rounds, status="waiting"):
        self.code, self.creator_id, self.private, self.rounds, self.status = code, creator_id, private, rounds, status
        self.seats: dict[int, Seat] = {}  # people; the other seats are bots
        self.match = None
        self.version = 0     # recorded moves
        self.revision = 0    # anything a viewer should hear about
        self.done_version = 0
        self.log = []        # recent events, a batch per change of version
        self.turn_since = self.done_at = 0.0
        self.empty_since = self.ended_at = None
        self.away = set()
        self.ready = set()

    def playing(self):
        """The seats a person still plays."""
        return {n: s for n, s in self.seats.items() if not s.gone}

    def seat_of(self, user_id):
        return next((n for n, s in self.playing().items() if s.user_id == user_id), None)


class Tables:
    def __init__(self, database, clock=time.time):
        self.database, self.clock = database, clock
        self.rng = random.Random()  # bot moods only
        self.tables: dict[str, Table] = {}
        self.lock = threading.RLock()
        self._loaded = False

    # --- loading ---

    def _load(self):
        """Running tables of before a restart. Lazy: solo play never touches the database."""
        if self._loaded:
            return
        now = self.clock()
        with self.database.transaction() as db:
            for entry in db.execute("SELECT * FROM tables WHERE status IN ('waiting', 'playing')").fetchall():
                table = Table(entry["code"], entry["creator_id"], bool(entry["private"]), entry["rounds"],
                              entry["status"])
                for seat in db.execute(
                        "SELECT seats.*, username FROM seats LEFT JOIN users ON users.id = seats.user_id "
                        "WHERE code = ?", (table.code,)):
                    table.seats[seat["seat"]] = Seat(seat["user_id"], seat["username"] or FORMER, now,
                                                     bool(seat["gone"]) or seat["user_id"] is None)
                if table.status == "playing":
                    moves = [json.loads(m["action"]) for m in db.execute(
                        "SELECT action FROM moves WHERE code = ? ORDER BY no", (table.code,))]
                    try:
                        self._replay(table, int(entry["seed"]), moves)
                    except ValueError:  # the rules changed since: give up this table, not all of them
                        logging.getLogger("uvicorn.error").exception("table %s cannot be restored", table.code)
                        db.execute("UPDATE tables SET status = 'aborted', finished_at = ? WHERE code = ?",
                                   (now, table.code))
                        continue
                    table.turn_since = table.done_at = now
                self.tables[table.code] = table
        self._loaded = True

    def _replay(self, table, seed, moves):
        table.match = matches.new_match(seed, table.rounds)
        for action in moves:
            if action == NEXT_ROUND:
                table.match = matches.next_round(table.match)
            else:
                table.match, _ = matches.apply(table.match, action)
            table.version += 1
            if table.match["state"]["phase"] == "done":
                table.done_version = table.version

    # --- finding ---

    def _find(self, code):
        self._load()
        if code not in self.tables:
            raise NotFound("Diesen Tisch gibt es nicht")
        return self.tables[code]

    def _seated(self, user, code):
        table = self._find(code)
        seat = table.seat_of(user["id"])
        if seat is None:
            raise Forbidden("Du sitzt nicht an diesem Tisch")
        table.seats[seat].seen = self.clock()
        return table, seat

    def _active(self, user_id):
        self._load()
        return next((t for t in self.tables.values()
                     if t.status in ("waiting", "playing") and t.seat_of(user_id) is not None), None)

    # --- lobby ---

    def lobby(self, user):
        with self.lock:
            mine = self._active(user["id"])
            now = self.clock()
            open_tables = [
                {"code": t.code, "rounds": t.rounds, "players": [s.name for s in t.seats.values()],
                 "free": 4 - len(t.seats)}
                for t in self.tables.values()
                if t.status == "waiting" and not t.private and len(t.seats) < 4
                and any(now - s.seen <= AWAY_AFTER_SECONDS for s in t.seats.values())]
            return {"mine": mine and mine.code, "open": open_tables[:50]}

    def create(self, user, rounds, private):
        if rounds not in ROUND_CHOICES:
            raise ValueError("Wähle 4, 8 oder 12 Runden")
        with self.lock:
            if self._active(user["id"]):
                raise Conflict("Du sitzt schon an einem Tisch")
            code = secrets.token_urlsafe(9)
            table = Table(code, user["id"], private, rounds)
            table.seats[SEAT_ORDER[0]] = Seat(user["id"], user["username"], self.clock())
            with self.database.transaction() as db:
                db.execute("INSERT INTO tables (code, creator_id, private, rounds, status, created_at) "
                           "VALUES (?, ?, ?, ?, 'waiting', ?)", (code, user["id"], private, rounds, self.clock()))
                db.execute("INSERT INTO seats (code, seat, user_id) VALUES (?, ?, ?)", (code, SEAT_ORDER[0], user["id"]))
            self.tables[code] = table
            return {"code": code}

    def room(self, user, code):
        """What someone with the link may know before and after sitting down."""
        with self.lock:
            table = self._find(code)
            seat = table.seat_of(user["id"])
            if seat is not None and table.status == "waiting":
                table.seats[seat].seen = self.clock()
            return {"code": code, "status": table.status, "rounds": table.rounds, "private": table.private,
                    "players": [table.seats[n].name if n in table.seats else None for n in range(4)],
                    "me": seat, "creator": seat is not None and table.creator_id == user["id"]}

    def join(self, user, code):
        with self.lock:
            table = self._find(code)
            if table.seat_of(user["id"]) is None:
                if self._active(user["id"]):
                    raise Conflict("Du sitzt schon an einem Tisch")
                free = next((n for n in SEAT_ORDER if n not in table.seats), None)
                if table.status != "waiting" or free is None:
                    raise Conflict("An diesem Tisch ist kein Platz mehr")
                with self.database.transaction() as db:
                    db.execute("INSERT INTO seats (code, seat, user_id) VALUES (?, ?, ?)", (code, free, user["id"]))
                table.seats[free] = Seat(user["id"], user["username"], self.clock())
                table.revision += 1
            return self.room(user, code)

    def leave(self, user, code):
        with self.lock:
            table, seat = self._seated(user, code)
            if table.status == "waiting":
                self._stand_up(table, seat)
            elif table.status == "playing":
                self._give_to_bot(table, seat)

    def _stand_up(self, table, seat):
        del table.seats[seat]
        with self.database.transaction() as db:
            if not table.seats:
                db.execute("DELETE FROM tables WHERE code = ?", (table.code,))
                del self.tables[table.code]
                return
            db.execute("DELETE FROM seats WHERE code = ? AND seat = ?", (table.code, seat))
            if all(s.user_id != table.creator_id for s in table.seats.values()):
                table.creator_id = next(iter(table.seats.values())).user_id
                db.execute("UPDATE tables SET creator_id = ? WHERE code = ?", (table.creator_id, table.code))
        table.revision += 1

    def _give_to_bot(self, table, seat):
        table.seats[seat].gone = True
        table.away.discard(seat)
        table.ready.discard(seat)
        table.revision += 1
        with self.database.transaction() as db:
            db.execute("UPDATE seats SET gone = 1 WHERE code = ? AND seat = ?", (table.code, seat))
        if not table.playing():
            self._end(table, "aborted")
        elif table.match["state"]["phase"] != "done" and table.match["state"]["to_move"] == seat:
            self._commit(table, [])

    def remove_user(self, user_id):
        """The account is deleted: free the seat, or let a bot play on."""
        with self.lock:
            self._load()
            for table in list(self.tables.values()):
                for seat, taken in list(table.seats.items()):
                    # An empty user_id at a waiting table: loaded after the account was already gone.
                    if taken.user_id != user_id and not (taken.user_id is None and table.status == "waiting"):
                        continue
                    taken.user_id, taken.name = None, FORMER
                    if table.status == "waiting":
                        self._stand_up(table, seat)
                    elif table.status == "playing" and not taken.gone:
                        self._give_to_bot(table, seat)

    # --- playing ---

    def start(self, user, code):
        with self.lock:
            table, _ = self._seated(user, code)
            if table.creator_id != user["id"]:
                raise Forbidden("Nur wer den Tisch eröffnet hat, kann starten")
            if table.status != "waiting":
                raise Conflict("Das Spiel läuft schon")
            seed = secrets.randbits(64)
            table.match = matches.new_match(seed, table.rounds)
            table.status = "playing"
            for seat in table.seats.values():
                seat.seen = self.clock()
            with self.database.transaction() as db:
                db.execute("UPDATE tables SET status = 'playing', seed = ? WHERE code = ?", (str(seed), code))
            self._commit(table, [])
            table.revision += 1

    def _commit(self, table, actions):
        """Applies the given (action, by_bot) pairs, lets the bots move, and stores all of it."""
        match, events, moves, results = table.match, [], [], []
        playing = table.playing()

        def make(action, bot):
            nonlocal match, events
            if action == NEXT_ROUND:
                match, new = matches.next_round(match), []
                events = []  # what came before belongs to the last round
            else:
                match, new = matches.apply(match, action)
            moves.append((action, bot))
            events += new
            if match["state"]["phase"] == "done" and action != NEXT_ROUND:
                entry = match["history"][-1]
                results.append(entry)
                table.done_version = table.version + len(moves)

        for action, bot in actions:
            make(action, bot)
        while match["state"]["phase"] != "done" and match["state"]["to_move"] not in playing:
            make(smart_bot.choose(matches.view_for(match, match["state"]["to_move"]), self.rng), True)

        finished = matches.game_over(match)
        with self.database.transaction() as db:
            db.executemany("INSERT INTO moves VALUES (?, ?, ?, ?)", [
                (table.code, table.version + n, json.dumps(action), bot) for n, (action, bot) in enumerate(moves)])
            db.executemany("INSERT INTO results VALUES (?, ?, ?, ?, ?)", [
                (table.code, r["round"], r["contract"], r["declarer"], json.dumps(r["payments"])) for r in results])
        table.match = match
        table.version += len(moves)
        table.revision += 1
        table.log = (table.log + [{"version": table.version, "round": match["round"], "events": events}])[-LOG_LENGTH:]
        table.turn_since = self.clock()
        if results:
            table.done_at = self.clock()
            table.ready = set()
        if finished:
            self._end(table, "finished")

    def _end(self, table, status):
        table.status, table.ended_at = status, self.clock()
        table.revision += 1
        with self.database.transaction() as db:
            db.execute("UPDATE tables SET status = ?, finished_at = ? WHERE code = ?",
                       (status, table.ended_at, table.code))

    def _response(self, table, me, after):
        if table.match is None:
            raise Conflict("Das Spiel hat noch nicht begonnen")
        names = rotate.row(seat_names({n: s.name for n, s in table.seats.items()}), me)
        names[0] = "Du"
        return {
            "id": table.code, "version": table.version, "events": [], "status": table.status,
            "view": rotate.view(matches.view_for(table.match, me), me),
            "log": [{**batch, "events": [rotate.event(e, me) for e in batch["events"]]}
                    for batch in table.log if batch["version"] > after],
            "names": names,
            # seats a bot is filling in for, and seats that are ready for the next round
            "away": rotate.row([n in table.away or (n in table.seats and table.seats[n].gone) for n in range(4)], me),
            "ready": rotate.row([n in table.ready for n in range(4)], me),
        }

    def view(self, user, code, after=-1):
        with self.lock:
            table, seat = self._seated(user, code)
            return self._response(table, seat, after)

    def act(self, user, code, version, action):
        """Raises NotFound, Forbidden, Conflict or ValueError (illegal action)."""
        with self.lock:
            table, seat = self._seated(user, code)
            if version != table.version:
                raise Conflict("Veralteter Stand")
            if table.status != "playing" or table.match["state"]["to_move"] != seat:
                raise ValueError("Du bist nicht am Zug")
            matches.apply(table.match, action)  # an illegal action stops here
            self._commit(table, [(action, False)])
            return self._response(table, seat, version)

    def next_round(self, user, code, version):
        """Marks the player as ready; the round is dealt once everyone present is."""
        with self.lock:
            table, seat = self._seated(user, code)
            if table.status != "playing" or table.match["state"]["phase"] != "done" or version < table.done_version:
                raise Conflict("Veralteter Stand")
            table.ready.add(seat)
            table.revision += 1
            self._deal_if_due(table)
            return self._response(table, seat, version)

    def _deal_if_due(self, table):
        present = set(table.playing()) - table.away
        if present <= table.ready or self.clock() - table.done_at >= NEXT_ROUND_SECONDS:
            table.ready = set()
            self._commit(table, [(NEXT_ROUND, True)])

    # --- time ---

    def seen(self, user_id, code):
        """A sign of life; returns the table's revision."""
        with self.lock:
            table = self._find(code)
            seat = table.seat_of(user_id)
            if seat is not None:
                table.seats[seat].seen = self.clock()
            return table.revision

    def tick(self):
        """Called about twice a second: who is away, whose time is up, what is over."""
        with self.lock:
            self._load()
            for table in list(self.tables.values()):
                self._tick(table, self.clock())

    def _tick(self, table, now):
        if table.status in ("finished", "aborted"):
            if now - table.ended_at > KEEP_SECONDS:
                del self.tables[table.code]
            return
        if table.status == "waiting":
            if all(now - s.seen > ABANDON_SECONDS for s in table.seats.values()):
                with self.database.transaction() as db:
                    db.execute("DELETE FROM tables WHERE code = ?", (table.code,))
                del self.tables[table.code]
            return
        playing = table.playing()
        away = {n for n, s in playing.items() if now - s.seen > AWAY_AFTER_SECONDS}
        if away != table.away:
            table.away = away
            table.revision += 1
        if len(away) == len(playing):  # nobody is watching: wait for them
            table.empty_since = table.empty_since or now
            table.turn_since = table.done_at = now
            if now - table.empty_since >= ABANDON_SECONDS:
                self._end(table, "aborted")
            return
        table.empty_since = None
        state = table.match["state"]
        if state["phase"] == "done":
            self._deal_if_due(table)
        elif now - table.turn_since >= (AWAY_TURN_SECONDS if state["to_move"] in away else TURN_SECONDS):
            view = matches.view_for(table.match, state["to_move"])
            self._commit(table, [(smart_bot.choose(view, self.rng), True)])
