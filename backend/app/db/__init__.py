"""SQLite storage: one connection per transaction, the schema is created on first use."""
import sqlite3
import threading
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    username_key TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    street TEXT NOT NULL,
    house_number TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    created_at REAL NOT NULL,
    terms_accepted_at REAL NOT NULL,
    verified_at REAL,
    blocked INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS email_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL,
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS held_names (
    username_key TEXT PRIMARY KEY,
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS tables (
    code TEXT PRIMARY KEY,
    creator_id INTEGER,
    private INTEGER NOT NULL,
    rounds INTEGER NOT NULL,
    status TEXT NOT NULL,              -- waiting, playing, finished, aborted
    seed TEXT,                         -- secret: it gives away every hand
    created_at REAL NOT NULL,
    finished_at REAL
);
-- People only; a seat without a row is a bot's. A deleted account leaves user_id empty.
CREATE TABLE IF NOT EXISTS seats (
    code TEXT NOT NULL REFERENCES tables(code) ON DELETE CASCADE,
    seat INTEGER NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    gone INTEGER NOT NULL DEFAULT 0,   -- left during the game; a bot plays on
    PRIMARY KEY (code, seat)
);
CREATE TABLE IF NOT EXISTS moves (
    code TEXT NOT NULL REFERENCES tables(code) ON DELETE CASCADE,
    no INTEGER NOT NULL,
    action TEXT NOT NULL,
    bot INTEGER NOT NULL,
    PRIMARY KEY (code, no)
);
CREATE TABLE IF NOT EXISTS results (
    code TEXT NOT NULL REFERENCES tables(code) ON DELETE CASCADE,
    round INTEGER NOT NULL,
    contract TEXT NOT NULL,
    declarer INTEGER NOT NULL,
    payments TEXT NOT NULL,
    PRIMARY KEY (code, round)
);
CREATE INDEX IF NOT EXISTS seats_by_user ON seats(user_id);
"""


class Database:
    def __init__(self, path):
        self.path = Path(path)
        self._ready = False
        self._lock = threading.Lock()

    def _connect(self):
        connection = sqlite3.connect(self.path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        return connection

    def _create(self):
        with self._lock:
            if self._ready:
                return
            self.path.parent.mkdir(parents=True, exist_ok=True)
            connection = self._connect()
            try:
                connection.execute("PRAGMA journal_mode = WAL")
                connection.executescript(SCHEMA)
            finally:
                connection.close()
            self._ready = True

    @contextmanager
    def transaction(self):
        """Commits at the end; an exception rolls everything back."""
        if not self._ready:
            self._create()
        connection = self._connect()
        try:
            connection.execute("BEGIN IMMEDIATE")  # check and write in one go
            yield connection
            connection.commit()
        finally:
            connection.close()  # discards what was not committed
