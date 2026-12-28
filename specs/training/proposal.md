# Trainingsmodus: Schnittstellen-Vorschlag

## Verhalten
- Startseite mit **Training** und **Spielen**; in beiden ein Umschalter. `#spielen`, `#training/4`.
- Partie und Kapitel bleiben beim Wechsel stehen (getrennte Spiel-IDs in `sessionStorage`).
- Alle Kapitel frei wählbar; Haken in `localStorage`.

## Wer macht was
- **Frontend:** Kapiteltexte, Quizze (Kapitel 1, 3, 6, 9: feste Antworten), Fortschritt.
- **Backend:** alle Übungen, in denen Karten gelegt werden (2, 4, 5, 7, 8), mit festen Karten und
  der vorhandenen Regel-Engine.

## Endpunkte
`POST /api/training` – geführte Übung starten

```json
{"exercise": "leger"}
```
Antwort wie `POST /api/games` (`id, version, view, events`), zusätzlich:
```json
{"lesson": {"step": 1, "steps": 2, "say": "Behalte zwei Karten.", "done": false}}
```

`POST /api/training/{id}/actions` – Zug wie bei `/api/games/{id}/actions`

```json
{"version": 0, "type": "behalten", "cards": [52, 46], "shown": []}
```

`GET /api/games/{id}/hint` – Tipp in der freien Runde

```json
{"action": {"type": "karte", "card": 52}}
```

Die freie Runde ist eine normale Partie (`POST /api/games`) mit eigener ID.

## Fehler
| Fall | Antwort |
|---|---|
| Unbekannte Übung oder ID | 404 |
| Veralteter Stand | 409 |
| Regelwidriger oder nicht der erwartete Zug | 422, `detail` = Resis Erklärung, Stand unverändert |
| Tipp, obwohl du nicht am Zug bist | 422 |

## Entschieden
1. Der Tipp hebt nur die Karte hervor, ohne Begründung.
2. In geführten Übungen gelten nur die erwarteten Züge.
