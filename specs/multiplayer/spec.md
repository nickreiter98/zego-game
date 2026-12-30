# Cego online: Nutzerkonten und Mehrspieler

**Revision 1** (erste Fassung). Basis: `main` (7e534c2). Freigegeben als Architektur am 30.12.2026.

## 1. Anforderungen

### Problem
Ein anonymer Mensch spielt gegen drei Bots, alle Spiele liegen im Arbeitsspeicher. Spieler sollen sich
registrieren und online mit ihren Nutzernamen gegeneinander spielen; freie Plätze füllen Bots.

### Entscheidungen
| Thema | Entscheidung |
|---|---|
| Tisch | immer 4 Sitze, 1–4 Menschen, Rest Bots |
| Länge | 4, 8 oder 12 Runden |
| Zugang | offene Registrierung, kein Mindestalter |
| Formular | Nutzername, E-Mail, Passwort, Name und Anschrift als Pflicht |
| Auth | selbst in FastAPI |
| Ohne Konto | Solo gegen Bots und Training wie bisher |
| Zusammenfinden | Lobby und Einladungslink |
| Verbindungsabbruch | Bot übernimmt, Rückkehr möglich |
| Speicher | SQLite auf eigenem AWS-Volume |
| Extras | Rangliste, Spielhistorie, kein Chat |

### Offen (vom Betreiber zu liefern, vor dem Freischalten)
- Name und Anschrift für Impressum und Datenschutzerklärung.
- Zweck der Pflichtanschrift (die Datenschutzerklärung muss ihn nennen).
- Produktivzugang für AWS SES.
- Ohne Mindestalter können Kinder ihre Anschrift hinterlegen; unter 16 kann dafür die Zustimmung der Eltern
  nötig sein. Bewusst so entschieden.

### Etappen (je ein Pull Request)
1. **Konten** (diese Spec, Abschnitte 2 und 3)
2. **Betrieb:** eigenes EBS-Volume, Snapshots, SES
3. **Mehrspieler:** Lobby, Einladungslink, Sitze, SSE, Sitzdrehung, Zugfristen, Rundenwahl
4. **Historie und Rangliste**

## 2. Etappe 1: Konten

### Umfang
Registrieren, E-Mail bestätigen, anmelden, abmelden, Passwort vergessen, Profil ändern, Konto löschen,
Konto sperren (Skript), Impressum und Datenschutzerklärung (Entwurf mit Platzhaltern).

**Nicht-Ziele:** Spielen mit anderen, Ändern von Nutzername oder E-Mail, echter Mailversand (Etappe 2).

### Regeln
- Nutzername: 3–20 Zeichen aus A–Z, Umlauten, ß, Ziffern, `_` und `-`; eindeutig ohne Groß/Klein. Reserviert:
  Du, Resi, Bärbel, Xaver, Admin, Cego. Eine kurze Sperrwortliste.
- Passwort: 10–128 Zeichen, gespeichert als Argon2id-Hash.
- Anmeldung mit Nutzername oder E-Mail, erst nach der Bestätigung. Jeder Fehlschlag (unbekannt, falsches
  Passwort, unbestätigt, gesperrt) hat dieselbe Meldung.
- Bestätigungslink 48 h, Reset-Link 1 h, beide einmal gültig. Ein Reset bestätigt die E-Mail mit.
- Sitzung 30 Tage, Cookie `cego_session` (HttpOnly, SameSite=Lax, Secure bei HTTPS). Neues Passwort und Sperren
  beenden alle Sitzungen.
- Nie bestätigte Konten werden nach 7 Tagen gelöscht (beim nächsten Registrieren).
- Keine Antwort verrät, ob eine E-Mail registriert ist. Ist sie es, bekommt der Inhaber eine Hinweis-Mail, und
  der gewünschte Nutzername bleibt wie bei einem neuen Konto 7 Tage belegt.
- Rate-Limit je IP und Stunde: Registrieren 5, Passwort vergessen 5; Anmelden 10 Fehlversuche in 15 Minuten.
  Honeypot-Feld statt Captcha.
- Änderungen am Konto nur mit `Content-Type: application/json` (sperrt fremde Formulare aus).

### Konfiguration (Umgebungsvariablen)
| Variable | Lokal | Container | Zweck |
|---|---|---|---|
| `CEGO_DB` | `backend/data/cego.db` | `/data/cego.db` | Datenbankdatei |
| `CEGO_BASE_URL` | `http://localhost:5173` | aus `.env` | Links in Mails |
| `CEGO_MAILER` | `log` | `off` | `log`: Mails ins Log; `off`: Registrierung geschlossen |

`off` ist im Container Vorgabe, damit ein Deployment vor Etappe 2 keine Konten annimmt.

### Oberfläche
| Adresse | Ansicht |
|---|---|
| `#konto` | Profil, ohne Anmeldung das Login |
| `#registrieren` | Anmeldeformular |
| `#bestaetigen/{token}` | E-Mail bestätigen |
| `#passwort-vergessen`, `#passwort-neu/{token}` | Passwort zurücksetzen |
| `#impressum`, `#datenschutz` | Rechtsseiten |

Die Startseite verlinkt Konto, Impressum und Datenschutz. Sie fragt dafür den Server nicht.

### Akzeptanzbeispiele
| # | Gegeben / Wenn / Dann |
|---|---|
| 1 | Gültiges Formular / registrieren / 202, Mail mit Bestätigungslink; die Datenbank enthält weder Passwort noch Token im Klartext. |
| 2 | Pflichtfeld leer, Passwort zu kurz, E-Mail ungültig oder Häkchen fehlt / registrieren / 422 mit deutscher Meldung, kein Konto. |
| 3 | Nutzername vergeben (auch anders geschrieben) oder reserviert / registrieren / 409 bzw. 422. |
| 4 | E-Mail schon registriert / registrieren / Antwort wie bei 1, Hinweis-Mail an den Inhaber, kein zweites Konto. |
| 5 | Bestätigungslink / einlösen / Konto bestätigt; zweites Mal oder abgelaufen: 422. |
| 6 | Bestätigtes Konto / anmelden mit Name oder E-Mail / Cookie, `GET /api/me` liefert das Profil ohne Hash. |
| 7 | Falsches Passwort, unbekannt oder unbestätigt / anmelden / 401 mit derselben Meldung. |
| 8 | Abgemeldet oder abgelaufen / `GET /api/me` / 401. |
| 9 | Passwort vergessen / Mail, neues Passwort / altes gilt nicht mehr, alte Sitzungen sind beendet. Unbekannte E-Mail: gleiche Antwort, keine Mail. |
| 10 | Angemeldet / Anschrift ändern / gespeichert; Nutzername und E-Mail bleiben. |
| 11 | Angemeldet / Konto löschen mit Passwort / Konto, Sitzungen und Token weg; falsches Passwort: 403. |
| 12 | Gesperrtes Konto / anmelden oder alte Sitzung / abgewiesen. |
| 13 | Zu viele Versuche / weiterer Versuch / 429. |
| 14 | `CEGO_MAILER=off` / registrieren oder Passwort vergessen / 503, Anmelden geht weiter. |
| 15 | Änderung ohne JSON-Content-Type / senden / 415, nichts geändert. |
| 16 | Ohne Konto / Solo-Spiel und Training / wie bisher. |

## 3. Architektur

```mermaid
flowchart TD
  web[frontend: account/] -->|HTTP/JSON, Cookie| api[api/accounts.py]
  api --> acc[accounts/service.py]
  acc --> db[(db: SQLite)]
  acc --> mail[accounts/mailer.py]
```

- `db/`: sqlite3 aus der Standardbibliothek, WAL, eine Verbindung je Transaktion, Schema beim ersten Zugriff.
- `accounts/`: Regeln, Sitzungen, E-Mail-Token, Mailer, Rate-Limit (im Speicher, ein Prozess), `admin.py`.
- `api/accounts.py`: Routen und Fehlercodes, keine Regeln.
- Hinter Caddy liest uvicorn die Client-IP aus `X-Forwarded-For` (`--proxy-headers`); Port 8000 ist nicht offen.

| Request | Körper | Ergebnis |
|---|---|---|
| `POST /api/auth/register` | Formular | 202 |
| `POST /api/auth/verify` | `{token}` | 204 |
| `POST /api/auth/login` | `{login, password}` | Profil, setzt Cookie |
| `POST /api/auth/logout` | `{}` | 204 |
| `POST /api/auth/forgot` | `{email}` | 202 |
| `POST /api/auth/reset` | `{token, password}` | 204 |
| `GET /api/me` | | Profil |
| `PATCH /api/me` | Name und Anschrift, optional `{password, new_password}` | Profil |
| `DELETE /api/me` | `{password}` | 204 |

Tabellen: `users`, `sessions`, `email_tokens`, `held_names`. Tokens liegen nur als SHA-256-Hash vor.

Für Etappe 2: Mails außerhalb der Anfrage verschicken, sonst verrät die Antwortzeit von „Passwort vergessen“
bekannte Adressen.

## 4. Etappe 2: Betrieb

### Umfang
Konten auf eigenem Volume mit Sicherungen, echter Mailversand, Schalter für die Registrierung.

**Nicht-Ziele:** SES-Produktivzugang beantragen (von Hand), Überwachung, automatisches Deployment,
Wiederherstellung automatisieren.

### Regeln
- Die Datenbank liegt auf einem verschlüsselten 1-GB-EBS-Volume in `eu-central-1c` (`prevent_destroy`).
  Täglich ein Snapshot, sieben werden behalten.
- Ein neuer Server bekommt das Volume zurück und formatiert es nie, wenn schon ein Dateisystem darauf ist.
  Ohne Volume startet Docker nicht, statt mit leerer Datenbank zu laufen.
- Der Container sieht nur `/data/app`; `/data/mail.env` daneben gehört root.
- Mails über SES von `noreply@cego.nick-reiter-consulting.de` (DKIM, DMARC). Die Server-Rolle darf nur senden,
  nur mit diesem Absender.
- Mails gehen nach der Antwort raus. Je Adresse höchstens 3 Mails pro Stunde.
- Die Registrierung ist zu, bis `infra/registration.sh open` läuft. Das Skript verweigert das, solange die
  Rechtsseiten Platzhalter enthalten.
- Aktiviert wird nur aus `main`: erst mergen, dann `terraform apply`.

### Akzeptanzbeispiele
| # | Gegeben / Wenn / Dann |
|---|---|
| 1 | Neues Volume / erster Start / formatiert, unter `/data` eingehängt, Registrierung zu. |
| 2 | Volume mit Daten / neuer Server / eingehängt, nicht formatiert, Konten noch da. |
| 3 | Volume fehlt oder unlesbar / Start / Abbruch, nichts formatiert, keine App. |
| 4 | Plan / Volume, Anhang, Snapshot-Regel, SES-Identität, DKIM, DMARC, Senderecht wie oben; IP und `cego`-Eintrag unverändert. |
| 5 | `CEGO_MAILER=ses` / Registrieren / Antwort sofort, Mail über SES; schlägt SES fehl, steht es im Log. |
| 6 | Platzhalter in den Rechtsseiten / `registration.sh open` / Abbruch mit Meldung. |
| 7 | SES-Sandbox / `registration.sh open` / Warnung. |
| 8 | Live / `smoke.sh` / App antwortet, Datenbank erreichbar, Domain bei SES bestätigt, Server in SSM. |

### Grenzen
- Ein neuer Server bedeutet einige Minuten Ausfall, laufende Spiele sind weg, Caddy holt ein neues Zertifikat.
- Die Wiederherstellung aus einem Snapshot (README) ist nicht erprobt.

## 5. Etappe 3: Mehrspieler

### Umfang
Lobby, Einladungslink, Warteraum, gemeinsames Spiel mit Live-Anzeige, Bots auf freien Plätzen, 4, 8 oder 12 Runden.

**Nicht-Ziele:** Chat, Zuschauer, Matchmaking, Tipp am Mehrspielertisch, mehrere Server-Prozesse.

### Regeln
- Ein Tisch je Konto. Wer zuerst beitritt, sitzt gegenüber. Freie Plätze bekommen Bots (Resi, Bärbel, Xaver).
- Offene Tische stehen in der Lobby, private nur unter ihrem Link. Nur wer den Tisch eröffnet hat, startet;
  geht diese Person, geht das Recht weiter.
- Jeder sieht sich auf Sitz 0; der Server dreht Sicht und Events. Fremde Karten verlassen den Server nie.
- 60 s je Zug, dann zieht der Bot. Ohne Lebenszeichen seit 10 s gilt jemand als weg: nach 10 s zieht der Bot.
- Die nächste Runde kommt, wenn alle Anwesenden bereit sind, spätestens nach 30 s.
- Ist niemand da, pausiert das Spiel; nach 30 Minuten ist es abgebrochen. Leere Wartetische verschwinden ebenso.
- Verlassen (zweimal klicken) gibt den Platz für den Rest der Partie an einen Bot. Konto löschen ebenso.
- Jeder Zug wird gespeichert. Nach einem Neustart wird das Spiel aus Startwert und Zügen nachgespielt; geht
  das nicht mehr (Regeln geändert), ist nur dieser Tisch abgebrochen.

### Akzeptanzbeispiele
| # | Gegeben / Wenn / Dann |
|---|---|
| 1 | Zwei Konten / Tisch eröffnen, per Link beitreten, starten / beide am selben Tisch mit Nutzernamen. |
| 2 | Fremdes Konto / Sicht, Stream oder Zug an diesem Tisch / 403. |
| 3 | Nicht am Zug oder alte Version / ziehen / 422 bzw. 409, nichts geändert. |
| 4 | Jemand zieht / die anderen sehen den Zug ohne Neuladen. |
| 5 | Fenster zu / Bot spielt weiter; Fenster auf: selbst weiterspielen. |
| 6 | Neustart des Servers / gleiche Sicht, gleiche Version, Spiel geht weiter. |
| 7 | 4 Runden / jeder gibt einmal, Punkte summieren sich zu 0, Ergebnisse gespeichert. |
| 8 | Ohne Anmeldung / Lobby oder Link / Hinweis zum Anmelden, danach zurück zum Tisch. |

### API
| Request | Ergebnis |
|---|---|
| `GET /api/tables` | eigener Tisch und offene Tische |
| `POST /api/tables` | `{rounds, private}` → `{code}` |
| `GET /api/tables/{code}/room` | Warteraum |
| `POST /api/tables/{code}/join`, `/leave`, `/start` | Platz nehmen, gehen, starten |
| `GET /api/tables/{code}` | Sicht des eigenen Sitzes |
| `GET /api/tables/{code}/stream` | SSE: dieselbe Sicht bei jeder Änderung, mit den Events seit der letzten |
| `POST /api/tables/{code}/actions`, `/rounds` | Zug, bereit für die nächste Runde |

Die Version eines Tisches ist die Zahl der gespeicherten Züge. Der Startwert ist geheim.

## 6. Etappe 4: Historie und Rangliste

### Regeln
- Historie (`#historie`, angemeldet): die eigenen letzten 50 beendeten Tische, jede Partie vom eigenen Sitz aus,
  mit allen Runden. Abgebrochene Partien zählen nicht.
- Rangliste (`#rangliste`, öffentlich): nur beendete Partien mit mindestens zwei Menschen; Rang nach Punkten je
  Runde, ab 24 gewerteten Runden. Sieg ist der höchste Stand am Tisch, auch geteilt.
- Wer eine Partie verlässt, bekommt trotzdem ihr Ergebnis: Der Bot spielt für diese Person weiter.
- Gelöschte und gesperrte Konten stehen nicht in der Rangliste; in fremden Historien heißen Gelöschte
  „Ehemaliger Spieler“.

### API
| Request | Ergebnis |
|---|---|
| `GET /api/history` | eigene Partien |
| `GET /api/ranking` | `{min_rounds, players}`, ohne Anmeldung |

### Grenze
Niemand prüft, ob hinter zwei Konten zwei Menschen stehen. Wer sich selbst mit einem Zweitkonto gegenübersitzt,
kann Punkte sammeln.
