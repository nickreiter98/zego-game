# Vorschlag: Cego als Docker-Container

Ziel: Die Anwendung später mit wenig Aufwand auf einem Server laufen lassen.

## Verhalten

- `docker compose up -d --build` startet das Spiel unter `http://<server>:8000`; anderer Port mit `PORT=…`.
- Ein Container liefert API, Kartenbilder und gebautes Frontend aus (mehrstufiges Image).
- `backend/uv.lock` fixiert die Python-Abhängigkeiten.
- Neustart nach Absturz oder Server-Reboot, Healthcheck, kein Root im Container, genau ein Worker.
- Die Entwicklung ohne Docker bleibt wie bisher.

## Stand des Spikes (`spike/docker`)

Auf dem Stand vor PR #2 (Training) lokal gebaut und geprüft: Container "healthy", Startseite, JS/CSS und alle 54 Kartenbilder erreichbar, neues Spiel anlegbar. Nicht geprüft: Spielen im Browser, Build auf einem amd64-Server.

## Offene Punkte und Empfehlung

| Punkt | Empfehlung |
|---|---|
| Aufbau | Ein Container statt nginx + Backend |
| HTTPS / Domain | Erst einmal ohne; später Reverse Proxy, wenn der Server feststeht |
| Auslieferung | Auf dem Server bauen (`git pull`), keine Registry |
| Spielstände | Bleiben im Speicher; ein Neustart beendet laufende Spiele |
