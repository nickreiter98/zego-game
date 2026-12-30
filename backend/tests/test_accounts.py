"""Acceptance examples of specs/multiplayer/spec.md, numbered as there."""
import re

import pytest
from fastapi.testclient import TestClient

from app.accounts import admin
from app.accounts.settings import Settings
from app.main import create_app

PASSWORD = "sehr-geheim-123"
FORM = {"username": "Moritz", "email": "moritz@example.com", "password": PASSWORD, "first_name": "Moritz",
        "last_name": "Muster", "street": "Hauptstraße", "house_number": "1", "postal_code": "78147",
        "city": "Vöhrenbach", "country": "Deutschland", "accepted": True}


class Outbox:
    def __init__(self):
        self.mails = []

    def send(self, to, subject, text):
        self.mails.append((to, subject, text))

    def token(self):
        return re.search(r"#(?:bestaetigen|passwort-neu)/(\S+)", self.mails[-1][2]).group(1)


class Server:
    def __init__(self, tmp_path, **settings):
        self.settings = Settings(db=tmp_path / "cego.db", **settings)
        self.app = create_app(tmp_path / "no-dist", self.settings)
        self.accounts = self.app.state.accounts
        self.mail = Outbox()
        if self.accounts.mailer:
            self.accounts.mailer = self.mail
        self.now = 1_000_000.0
        self.accounts.clock = lambda: self.now
        self.client = TestClient(self.app)

    def post(self, path, body):
        return self.client.post(f"/api/{path}", json=body)

    def register(self, **over):
        return self.post("auth/register", {**FORM, **over})

    def login(self, login="Moritz", password=PASSWORD):
        return self.post("auth/login", {"login": login, "password": password})

    def account(self):
        """A confirmed account, not yet signed in."""
        assert self.register().status_code == 202
        assert self.post("auth/verify", {"token": self.mail.token()}).status_code == 204

    def count(self, table):
        with self.accounts.database.transaction() as db:
            return db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]


@pytest.fixture
def server(tmp_path):
    return Server(tmp_path)


def test_1_register_stores_no_secret_in_the_clear(server, tmp_path):
    assert server.register().status_code == 202
    to, subject, text = server.mail.mails[0]
    assert to == "moritz@example.com" and "http://localhost:5173/#bestaetigen/" in text
    stored = b"".join(p.read_bytes() for p in tmp_path.glob("cego.db*"))
    assert PASSWORD.encode() not in stored and server.mail.token().encode() not in stored
    assert b"$argon2id$" in stored


@pytest.mark.parametrize("over, message", [
    ({"first_name": " "}, "Vorname"), ({"city": ""}, "Ort"), ({"password": "kurz"}, "Passwort"),
    ({"password": "x" * 129}, "Passwort"), ({"email": "moritz"}, "E-Mail"), ({"accepted": False}, "Datenschutz"),
    ({"username": "ab"}, "Nutzername"), ({"username": "Mоritz"}, "Nutzername"),  # a Cyrillic o
    ({"street": "a\nb"}, "Straße"),
])
def test_2_incomplete_or_wrong_form(server, over, message):
    response = server.register(**over)
    assert response.status_code == 422 and message in response.json()["detail"]
    assert server.count("users") == 0 and server.mail.mails == []


def test_3_taken_and_reserved_names(server):
    assert server.register(username="Jörg").status_code == 202
    assert server.register(username="JÖRG", email="b@example.com").status_code == 409


@pytest.mark.parametrize("name", ["Resi", "bärbel", "XAVER", "Admin", "xHitlerx"])
def test_3_reserved_and_banned_names(server, name):
    response = server.register(username=name)
    assert response.status_code == 422 and "nicht verwenden" in response.json()["detail"]


def test_4_known_email_answers_like_a_new_one(server):
    server.account()
    again = server.register(username="Zweiter", email="MORITZ@example.com")
    assert again.status_code == 202 and again.json() == {}
    assert server.count("users") == 1
    assert "schon ein Konto" in server.mail.mails[-1][1]
    # neither a second registration nor a login tells the difference
    assert server.register(username="Zweiter", email="neu@example.com").status_code == 409
    assert server.login("Zweiter").status_code == 401


def test_4_honeypot_creates_nothing(server):
    assert server.register(website="http://spam.example").status_code == 202
    assert server.count("users") == 0 and server.mail.mails == []


def test_5_link_works_once_and_expires(server):
    server.register()
    token = server.mail.token()
    server.now += 48 * 3600 + 1
    assert server.post("auth/verify", {"token": token}).status_code == 422
    server.now -= 2
    assert server.post("auth/verify", {"token": token}).status_code == 204
    assert server.post("auth/verify", {"token": token}).status_code == 422


def test_5_unconfirmed_accounts_go_after_a_week(server):
    server.register()
    server.now += 7 * 24 * 3600 + 1
    assert server.register().status_code == 202  # name and address are free again
    assert server.count("users") == 1 and server.count("email_tokens") == 1


@pytest.mark.parametrize("login", ["Moritz", "moritz", "Moritz@Example.com"])
def test_6_login_with_name_or_email(server, login):
    server.account()
    response = server.login(login)
    assert response.status_code == 200
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "secure" not in cookie
    profile = server.client.get("/api/me").json()
    assert profile == {k: v for k, v in FORM.items() if k not in ("password", "accepted")}


def test_6_secure_cookie_behind_https(tmp_path):
    server = Server(tmp_path, base_url="https://cego.example.com")
    server.account()
    assert "secure" in server.login().headers["set-cookie"].lower()


def test_7_every_failed_login_reads_the_same(server):
    server.register()
    unconfirmed = server.login()
    server.post("auth/verify", {"token": server.mail.token()})
    answers = [unconfirmed, server.login(password="falsch-falsch"), server.login("Niemand"),
               server.login(password="x" * 10_000)]
    assert {a.status_code for a in answers} == {401} and len({a.json()["detail"] for a in answers}) == 1


def test_8_no_session_logout_and_expiry(server):
    server.account()
    assert server.client.get("/api/me").status_code == 401
    server.login()
    token = server.client.cookies["cego_session"]
    assert server.post("auth/logout", {}).status_code == 204
    server.client.cookies.set("cego_session", token)
    assert server.client.get("/api/me").status_code == 401  # ended on the server, not only in the browser
    server.client.cookies.clear()
    server.login()
    server.now += 30 * 24 * 3600 + 1
    assert server.client.get("/api/me").status_code == 401


def test_9_forgotten_password(server):
    server.account()
    server.login()
    assert server.post("auth/forgot", {"email": "Moritz@example.com"}).status_code == 202
    token = server.mail.token()
    assert server.post("auth/reset", {"token": token, "password": "kurz"}).status_code == 422
    assert server.post("auth/reset", {"token": token, "password": "ganz-neues-wort"}).status_code == 204
    assert server.client.get("/api/me").status_code == 401
    assert server.login().status_code == 401
    assert server.login(password="ganz-neues-wort").status_code == 200
    assert server.post("auth/reset", {"token": token, "password": "noch-ein-neues"}).status_code == 422


def test_9_reset_confirms_the_address(server):
    server.register()
    server.post("auth/forgot", {"email": FORM["email"]})
    server.post("auth/reset", {"token": server.mail.token(), "password": "ganz-neues-wort"})
    assert server.login(password="ganz-neues-wort").status_code == 200


def test_9_unknown_email_gets_the_same_answer_and_no_mail(server):
    response = server.post("auth/forgot", {"email": "wer@example.com"})
    assert response.status_code == 202 and response.json() == {} and server.mail.mails == []


def test_10_change_address_and_password(server):
    server.account()
    server.login()
    changed = server.client.patch("/api/me", json={"city": "Furtwangen", "username": "Neu", "email": "x@y.de"})
    assert changed.json()["city"] == "Furtwangen" and changed.json()["street"] == "Hauptstraße"
    assert changed.json()["username"] == "Moritz" and changed.json()["email"] == FORM["email"]
    assert server.client.patch("/api/me", json={"city": ""}).status_code == 422
    wrong = {"password": "falsch-falsch", "new_password": "ganz-neues-wort"}
    assert server.client.patch("/api/me", json=wrong).status_code == 403
    assert server.client.patch("/api/me", json={**wrong, "password": PASSWORD}).status_code == 200
    assert server.client.get("/api/me").status_code == 401
    assert server.login(password="ganz-neues-wort").status_code == 200


def test_11_delete_account(server):
    server.account()
    server.login()
    wrong = server.client.request("DELETE", "/api/me", json={"password": "falsch-falsch"})
    assert wrong.status_code == 403 and server.count("users") == 1
    assert server.client.request("DELETE", "/api/me", json={"password": PASSWORD}).status_code == 204
    assert [server.count(t) for t in ("users", "sessions", "email_tokens")] == [0, 0, 0]


def test_12_blocked_account(server, monkeypatch, capsys):
    server.account()
    server.login()
    monkeypatch.setenv("CEGO_DB", str(server.settings.db))
    admin.main(["block", "moritz"])
    assert "blocked" in capsys.readouterr().out
    assert server.client.get("/api/me").status_code == 401
    assert server.login().status_code == 401
    mails = len(server.mail.mails)
    server.post("auth/forgot", {"email": FORM["email"]})
    assert len(server.mail.mails) == mails
    with pytest.raises(SystemExit):
        admin.main(["block", "niemand"])


def test_13_rate_limits(server):
    server.account()  # one registration of five
    for n in range(4):
        server.register(username=f"Spieler{n}", email=f"{n}@example.com")
    assert server.register(username="Sechster", email="6@example.com").status_code == 429
    for _ in range(3):
        assert server.login().status_code == 200  # successes do not count
    for _ in range(10):
        assert server.login(password="falsch-falsch").status_code == 401
    assert server.login().status_code == 429
    for n in range(5):
        assert server.post("auth/forgot", {"email": f"{n}@example.com"}).status_code == 202
    assert server.post("auth/forgot", {"email": "a@example.com"}).status_code == 429


def test_13_typos_and_taken_names_do_not_lock_out(server):
    server.account()
    for _ in range(10):
        assert server.register(city="", email="neu@example.com").status_code == 422
    for _ in range(3):
        assert server.register(email="neu@example.com").status_code == 409
    assert server.register(username="Anders", email="neu@example.com").status_code == 202


def test_13_mails_per_address_are_limited(server):
    """Also when the requests come from many addresses; known and unknown ones read the same."""
    server.account()  # one mail
    ip = iter(range(100))
    for email, allowed in ((FORM["email"], 2), ("niemand@example.com", 3)):
        answers = [_from(server, f"10.0.0.{next(ip)}", email) for _ in range(allowed + 1)]
        assert answers == [202] * allowed + [429]


def _from(server, ip, email):
    client = TestClient(server.app, client=(ip, 1234))
    return client.post("/api/auth/forgot", json={"email": email}).status_code


def test_14_closed_without_mailer(tmp_path):
    open_server = Server(tmp_path)
    open_server.account()
    closed = Server(tmp_path, mailer="off")
    assert closed.register(username="Neu", email="neu@example.com").status_code == 503
    assert closed.post("auth/forgot", {"email": FORM["email"]}).status_code == 503
    closed.now = open_server.now
    assert closed.login().status_code == 200


@pytest.mark.parametrize("method, path", [
    ("POST", "auth/register"), ("POST", "auth/logout"), ("PATCH", "me"), ("DELETE", "me")])
def test_15_only_json_changes_anything(server, method, path):
    server.account()
    server.login()
    response = server.client.request(method, f"/api/{path}", content='{"password": "' + PASSWORD + '"}',
                                     headers={"Content-Type": "text/plain"})
    assert response.status_code == 415
    assert server.count("users") == 1 and server.client.get("/api/me").status_code == 200


def test_16_solo_game_needs_no_account(server):
    assert server.client.post("/api/games").status_code == 200
    assert server.client.post("/api/training", json={"exercise": "stich"}).status_code == 200
    assert not server.settings.db.exists()  # and touches no database
