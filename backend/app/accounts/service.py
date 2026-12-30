"""Accounts, sessions and the links sent by mail. Secrets are stored as hashes only."""
import hashlib
import secrets
import time

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error

from . import forms
from .limits import RateLimit

DAY = 24 * 3600
SESSION_SECONDS = 30 * DAY
VERIFY_SECONDS = 2 * DAY
RESET_SECONDS = 3600
UNVERIFIED_SECONDS = 7 * DAY

# Modest memory: the server has 1 GB.
_hasher = PasswordHasher(time_cost=2, memory_cost=19456, parallelism=1)
_no_user = _hasher.hash("nobody has this password")  # keeps an unknown login as slow as a known one


class Unauthorized(Exception):
    pass


class Forbidden(Exception):
    pass


class Taken(Exception):
    pass


class Closed(Exception):
    pass


def _digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def _matches(password_hash, password):
    if len(password) > forms.PASSWORD_LENGTH[1]:
        return False
    try:
        return _hasher.verify(password_hash, password)
    except Argon2Error:
        return False


def _profile(user):
    return {field: user[field] for field in ("username", "email", *forms.ADDRESS)}


class Accounts:
    def __init__(self, database, mailer, base_url, clock=time.time):
        self.database, self.mailer, self.base_url, self.clock = database, mailer, base_url, clock
        self.registrations = RateLimit(5, 3600)
        self.forgotten = RateLimit(5, 3600)
        self.failures = RateLimit(10, 900)
        self.mails = RateLimit(3, 3600)  # per address, or anyone could flood a stranger's mailbox

    def _open(self):
        if self.mailer is None:
            raise Closed("Die Registrierung ist noch nicht freigeschaltet")

    def _new_token(self, db, user_id, purpose, seconds):
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO email_tokens VALUES (?, ?, ?, ?)",
                   (_digest(token), user_id, purpose, self.clock() + seconds))
        return token

    def _use_token(self, db, token, purpose):
        row = db.execute("SELECT user_id FROM email_tokens WHERE token_hash = ? AND purpose = ? AND expires_at > ?",
                         (_digest(token), purpose, self.clock())).fetchone()
        if row is None:
            raise forms.Invalid("Der Link ist ungültig oder abgelaufen")
        db.execute("DELETE FROM email_tokens WHERE user_id = ? AND purpose = ?", (row["user_id"], purpose))
        return row["user_id"]

    def register(self, form, ip):
        self._open()
        if form.get("website"):  # the honeypot: only bots fill it
            return
        name = forms.username(form.get("username", ""))
        key = forms.name_key(name)
        email = forms.email(form.get("email", ""))
        password = forms.password(form.get("password", ""))
        address = forms.address(form)
        if not form.get("accepted"):
            raise forms.Invalid("Bitte bestätige die Datenschutzerklärung")
        self.registrations.take(ip)  # from here on it costs: typos do not count against the limit
        password_hash = _hasher.hash(password)  # before looking up the address: both ways take as long
        now = self.clock()
        with self.database.transaction() as db:
            db.execute("DELETE FROM users WHERE verified_at IS NULL AND created_at < ?", (now - UNVERIFIED_SECONDS,))
            db.execute("DELETE FROM held_names WHERE expires_at < ?", (now,))
            if (db.execute("SELECT 1 FROM users WHERE username_key = ?", (key,)).fetchone()
                    or db.execute("SELECT 1 FROM held_names WHERE username_key = ?", (key,)).fetchone()):
                raise Taken("Dieser Nutzername ist schon vergeben")
            self.mails.take(email)  # both ways below send one
            if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
                # As if a new account held the name, or a second try would tell that the address is known.
                db.execute("INSERT INTO held_names VALUES (?, ?)", (key, now + UNVERIFIED_SECONDS))
                subject = "Cego: Du hast schon ein Konto"
                text = (f"Jemand wollte sich mit deiner Adresse registrieren. Du hast schon ein Konto.\n"
                        f"Passwort vergessen? {self.base_url}/#passwort-vergessen")
            else:
                columns = {"username": name, "username_key": key, "email": email, "password_hash": password_hash,
                           **address, "created_at": now, "terms_accepted_at": now}
                user_id = db.execute(f"INSERT INTO users ({', '.join(columns)}) VALUES "
                                     f"({', '.join('?' * len(columns))})", list(columns.values())).lastrowid
                token = self._new_token(db, user_id, "verify", VERIFY_SECONDS)
                subject = "Cego: Bitte bestätige deine E-Mail"
                text = (f"Hallo {name},\n\nbestätige dein Konto (48 Stunden gültig):\n"
                        f"{self.base_url}/#bestaetigen/{token}")
        self.mailer.send(email, subject, text)

    def verify(self, token):
        with self.database.transaction() as db:
            user_id = self._use_token(db, token, "verify")
            db.execute("UPDATE users SET verified_at = ? WHERE id = ?", (self.clock(), user_id))

    def login(self, login, password, ip):
        """Returns (session token, profile)."""
        self.failures.take(ip)  # given back on success, so only failures count
        login = login.strip()
        with self.database.transaction() as db:
            user = db.execute("SELECT * FROM users WHERE username_key = ? OR email = ?",
                              (forms.name_key(login), login.lower())).fetchone()
        right = _matches(user["password_hash"] if user else _no_user, password)
        if not (user and right and user["verified_at"] and not user["blocked"]):
            raise Unauthorized("Anmeldung fehlgeschlagen: Name oder Passwort falsch, oder die E-Mail ist noch "
                               "nicht bestätigt")
        self.failures.give_back(ip)
        token = secrets.token_urlsafe(32)
        with self.database.transaction() as db:
            db.execute("DELETE FROM sessions WHERE expires_at <= ?", (self.clock(),))
            db.execute("INSERT INTO sessions VALUES (?, ?, ?)",
                       (_digest(token), user["id"], self.clock() + SESSION_SECONDS))
        return token, _profile(user)

    def logout(self, session):
        with self.database.transaction() as db:
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (_digest(session or ""),))

    def _user(self, db, session):
        user = db.execute(
            "SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id "
            "WHERE token_hash = ? AND expires_at > ? AND NOT blocked", (_digest(session or ""), self.clock())).fetchone()
        if user is None:
            raise Unauthorized("Bitte melde dich an")
        return user

    def member(self, session):
        """Who is asking: id and name of the signed-in user."""
        with self.database.transaction() as db:
            user = self._user(db, session)
            return {"id": user["id"], "username": user["username"]}

    def profile(self, session):
        with self.database.transaction() as db:
            return _profile(self._user(db, session))

    def forgot(self, email, ip):
        self._open()
        self.forgotten.take(ip)
        email = forms.email(email)
        self.mails.take(email)  # for known and unknown addresses alike
        with self.database.transaction() as db:
            user = db.execute("SELECT id FROM users WHERE email = ? AND NOT blocked", (email,)).fetchone()
            if user is None:
                return
            token = self._new_token(db, user["id"], "reset", RESET_SECONDS)
        self.mailer.send(email, "Cego: Neues Passwort",
                         f"Lege ein neues Passwort fest (1 Stunde gültig):\n{self.base_url}/#passwort-neu/{token}")

    def reset(self, token, password):
        password_hash = _hasher.hash(forms.password(password))
        with self.database.transaction() as db:
            user_id = self._use_token(db, token, "reset")
            # The link reached the mailbox, so the address is confirmed.
            db.execute("UPDATE users SET password_hash = ?, verified_at = COALESCE(verified_at, ?) WHERE id = ?",
                       (password_hash, self.clock(), user_id))
            db.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))

    def _confirm(self, session, password, ip):
        """The signed-in user, after checking their password once more."""
        with self.database.transaction() as db:
            user = self._user(db, session)
        self.failures.take(ip)
        if not _matches(user["password_hash"], password):
            raise Forbidden("Das Passwort ist falsch")
        self.failures.give_back(ip)
        return user

    def update(self, session, changes, ip):
        """Changes the given address fields; with `new_password` also the password, which ends all sessions."""
        password_hash = None
        if changes.get("new_password"):
            self._confirm(session, changes.get("password") or "", ip)
            password_hash = _hasher.hash(forms.password(changes["new_password"]))
        with self.database.transaction() as db:
            user = self._user(db, session)
            values = forms.address({f: changes[f] if changes.get(f) is not None else user[f] for f in forms.ADDRESS})
            if password_hash:
                values["password_hash"] = password_hash
                db.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
                db.execute("DELETE FROM email_tokens WHERE user_id = ?", (user["id"],))
            db.execute(f"UPDATE users SET {', '.join(f'{column} = ?' for column in values)} WHERE id = ?",
                       [*values.values(), user["id"]])
            return _profile({**dict(user), **values})

    def delete(self, session, password, ip):
        user = self._confirm(session, password, ip)
        with self.database.transaction() as db:
            db.execute("DELETE FROM users WHERE id = ?", (user["id"],))  # sessions and tokens go with it
        return user["id"]

    def block(self, username):
        """Returns whether there is such a user."""
        with self.database.transaction() as db:
            user = db.execute("SELECT id FROM users WHERE username_key = ?", (forms.name_key(username),)).fetchone()
            if user is None:
                return False
            db.execute("UPDATE users SET blocked = 1 WHERE id = ?", (user["id"],))
            db.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
            db.execute("DELETE FROM email_tokens WHERE user_id = ?", (user["id"],))
            return True
