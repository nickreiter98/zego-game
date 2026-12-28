# Spezifikation: Docker-Betrieb für Cego

**Revision 1** – erste Fassung nach `proposal.md`; neu: HTTPS über Caddy, weil eine Domain unter nick-reiter-consulting.de genutzt wird.

## Anforderungen

**Problem:** Die Anwendung soll mit wenig Aufwand auf einem eigenen Server unter einer eigenen Domain laufen.

**Nicht-Ziele:** Login, dauerhafte Spielstände, CI/CD, Image-Registry, Server- und DNS-Einrichtung selbst, mehrere Instanzen.

### Abnahmebeispiele

| Nr | Gegeben | Wenn | Dann |
|---|---|---|---|
| 1 | frischer Klon, Docker läuft | `docker compose up -d --build` | beide Container laufen, `cego` ist "healthy" |
| 2 | Container laufen, keine `.env` | `GET http://localhost/` und die dort verlinkten Dateien | Startseite, JS und CSS antworten mit 200 |
| 3 | Container laufen | `GET /api/cards`, jedes Kartenbild, `POST /api/games` | 54 Karten, alle Bilder 200, neues Spiel |
| 4 | Container laufen | `GET /api/games/unbekannt`, `GET /gibt-es-nicht` | 404, API-Fehler bleiben JSON |
| 5 | Container laufen | Port 8000 des Hosts wird angefragt | nicht erreichbar; Zugang nur über Caddy |
| 6 | Container laufen | Prozess im App-Container prüfen | läuft nicht als root |
| 7 | `DOMAIN=localhost` | `GET https://localhost/` | 200 über TLS (internes Zertifikat); HTTP leitet auf HTTPS um |
| 8 | Entwicklung ohne Docker, kein `frontend/dist` | Backend starten, Tests ausführen | Verhalten wie bisher |

### Vertrag (Konfiguration auf dem Server, Datei `.env`)

```sh
DOMAIN=cego.nick-reiter-consulting.de   # leer oder ":80" = nur HTTP
HTTP_PORT=80                            # optional
HTTPS_PORT=443                          # optional
```

### Entscheidungen

- Ein App-Container für API, Kartenbilder und Frontend.
- Auf dem Server bauen: `git pull && docker compose up -d --build`.
- Spielstände im Speicher; ein Neustart beendet laufende Spiele.

### Starten und Testen

- Lokal: `colima start`, dann `docker compose up -d --build`, Spiel unter `http://localhost`.
- `./test.sh` wie bisher (Beispiel 8), neu `./test_docker.sh` für Beispiele 1–7 (braucht Docker).

## Architektur

```mermaid
flowchart LR
  B[Browser] -->|443 / 80| C["Caddy (neu)"]
  C -->|8000, intern| A["cego: FastAPI (geändert)"]
  A --> S["gebautes Frontend (neu)"]
  A --> P[Kartenbilder]
  C --> V[("Volume: Zertifikate (neu)")]
```

```mermaid
sequenceDiagram
  participant B as Browser
  participant C as Caddy
  participant A as cego
  B->>C: GET https://DOMAIN/
  C->>A: GET /
  A-->>B: Frontend
  B->>C: POST /api/games
  C->>A: POST /api/games
  A-->>B: Spielstand (JSON)
```

### Dateien

`spike/docker` enthält eine getestete Vorlage (Stand vor PR #2); neu aufbauen, nicht mergen.

| Datei | Änderung |
|---|---|
| `Dockerfile` | neu: Frontend mit Node bauen, Abhängigkeiten mit uv aus der Lock-Datei, schlankes Python-Image, Nutzer `nobody`, Healthcheck, ein Worker |
| `compose.yaml` | neu: `cego` (ohne veröffentlichten Port) und `caddy`, `restart: unless-stopped`, Volumes |
| `Caddyfile` | neu: `{$DOMAIN}` → `reverse_proxy cego:8000` |
| `.dockerignore` | neu: nur das Benötigte in den Build-Kontext |
| `.env.example`, `.gitignore` | Vorlage neu; `.env` ignorieren |
| `backend/app/main.py` | `frontend/dist` ausliefern, falls vorhanden |
| `backend/uv.lock` | neu: fixierte Python-Versionen |
| `backend/tests/test_docker_static.py` | neu: Beispiel 8 und Auslieferung des Frontends |
| `test_docker.sh` | neu: Beispiele 1–7, räumt die Container danach ab |
| `README.md` | Abschnitt Betrieb: Server, DNS-Eintrag, `.env`, Update, Tests |

Zum Lesen: `backend/app/cego/cards.py`, `build.py` (Laufzeitdateien), `frontend/package.json`.

**Neue Abhängigkeiten:** Docker-Images `node:24-slim`, `python:3.13-slim`, `caddy:2`, `ghcr.io/astral-sh/uv`.

**Verworfen:** nginx + Certbot (mehr Konfiguration), Registry (zusätzliche Infrastruktur), mehrere Worker (Spiele liegen im Speicher eines Prozesses).

## Risiken und offene Fragen

| Punkt | Empfehlung |
|---|---|
| Ohne Login kann jeder Spiele anlegen; der Speicher wächst bis zum Neustart | Für den privaten Gebrauch akzeptieren; Begrenzung als eigenes Feature |
| Welche Adresse? | `cego.nick-reiter-consulting.de`, damit die Hauptdomain frei bleibt; nur in `.env` |
| Läuft auf dem Server schon ein Webserver auf 80/443? | Dann ohne Caddy betreiben und den vorhandenen nutzen; bitte vorab prüfen |
| Echtes Zertifikat lokal nicht testbar | Beim ersten Deployment prüfen: DNS-A-Record zeigt auf den Server, 80 und 443 offen |
