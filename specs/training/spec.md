# Cego-Training, Etappe 1

**Revision 1** (erste Fassung). Basis: `main` (3dec19e). Vorlage: Tag `spike-training-approved`.

## 1. Anforderungen

### Problem
Die App lässt dich Cego spielen, bringt es dir aber nicht bei. Wer Stichspiele kennt, soll Cego in der Stube
lernen: lesen, üben, eine erste Runde mit Hilfe spielen und jederzeit zum Spielen wechseln.

### Umfang
| In Etappe 1 | Erst in Etappe 2 (eigene Spec) |
|---|---|
| Startseite und Umschalter | Quiz „Gehst du mit?“ (Kapitel 8) |
| Lehrbuch mit 12 Kapiteln | Geführte Solo-Runde mit Ulti (Kapitel 9) |
| Übersicht „Spielformen“ am Spieltisch | Bettel-, Piccolo-, Räuber-Runde (Kapitel 10) |
| Quiz zu Kartenhöhe (2) und Zählen (4) | Quiz Abrechnen (Kapitel 11) |
| Übungen Stich (3) und Leger (6) | |
| Erste Runde geführt und freie Runde mit Tipp (12) | |

**Nicht-Ziele:** Konten, Datenbank, Fortschritt auf dem Server, begründete Tipps, andere Sprachen,
Änderungen an Regeln oder Computergegnern.

### Screenshots des Spikes
| Startseite | Kapitel |
|---|---|
| ![Startseite](img/start.png) | ![Kapitel](img/kapitel.png) |
| **Übung am Tisch** | **Spielformen** |
| ![Übung](img/uebung.png) | ![Spielformen](img/spielformen.png) |

### Zustände der Oberfläche
| Adresse | Ansicht |
|---|---|
| leer | Startseite: **Training** oder **Spielen** |
| `#spielen` | Spieltisch wie bisher, plus Knopf „Spielformen“ und Umschalter |
| `#training/N` | Kapitel N zum Lesen, mit Inhaltsverzeichnis (N ab 0) |
| `#training/N/uebung` | Übung zu Kapitel N (Quiz oder Tisch) |

### Entscheidungen
- Kapiteltexte, Grafiken, Übersicht und Aussehen kommen **unverändert aus dem Spike** (`chapters.tsx`,
  `figures.tsx`, `Forms.tsx`, CSS). Die Logik wird sauber neu gebaut.
- Überall „Trumpf/Trümpfe“. `Truck…`, `Pig`, `Hanor` sind nur Kennungen und nie sichtbar.
- In geführten Übungen gelten nur die erwarteten Züge. Sonst erklärt Resi warum, der Stand bleibt.
- Haken: Lesekapitel bei „Weiter“, Übungskapitel erst, wenn die Übung geschafft ist.
- Partie, jede Übung und die freie Runde haben eigene Stände und überstehen Wechsel und Neuladen
  (`sessionStorage`). Haken liegen in `localStorage`. Ein Neustart des Servers verwirft Stände; dann beginnt
  die Übung neu.
- Den Tipp gibt es nur in der freien Runde, nicht unter „Spielen“.

### Akzeptanzbeispiele
| # | Gegeben / Wenn / Dann |
|---|---|
| 1 | Erster Besuch / Seite öffnen / Startseite mit zwei Wahlen, es wird noch kein Spiel angelegt. |
| 2 | Laufende Partie / zu Training und zurück / dieselbe Partie im selben Stand. Auch nach Neuladen. |
| 3 | Kartenflug läuft / Umschalter gedrückt / kein Fehler; beim Zurückkehren zeigt der Tisch den Serverstand. |
| 4 | Training / Kapitel im Verzeichnis wählen / jedes der 12 ist sofort lesbar, „Zurück“ und „Weiter“ führen durch. Unbekannte Nummer: zuletzt gelesenes Kapitel. |
| 5 | Kapitel gelesen / „Weiter“ / Haken, der Neuladen übersteht. Bei Übungskapiteln setzt „Weiter“ keinen. |
| 6 | Spieltisch / „Spielformen“ / 15 Spielformen in drei Gruppen, einzeln aufklappbar, per Tastatur bedienbar; Escape schließt, die Partie bleibt. |
| 7 | Beliebige Ansicht mit Karten / Kartennamen lesen / „Trumpf 7“, „Pik König“; nie „Truck“, „Pig“, „Hanor“. |
| 8 | Quiz Kartenhöhe / richtige bzw. falsche Karte / weiter mit Erklärung bzw. Erklärung und nochmal. Nach Frage 5 Haken. |
| 9 | Quiz Zählen / drei Stiche (9, 6, 5 Punkte), je drei Vorschläge / wie bei 8. |
| 10 | Übung Stich / drei Stiche nacheinander (Storyline Kapitel 2) / nur erlaubte Karten zählen; beim dritten gelten Trumpf 2 und Trumpf 19. |
| 11 | Übung Leger / Trumpf 20 und 14 behalten, Herz Dame drücken / geschafft, Haken, „Weiter“. |
| 12 | Übung Leger / jede andere Wahl / Resis passende Erklärung (Storyline Kapitel 4), Stand und Version unverändert. |
| 13 | Erste Runde / elf Stiche spielen / je Zug gilt die erwartete Karte (hervorgehoben); an fünf Momenten erklärt Resi. Am Ende Abrechnung und Haken. |
| 14 | Freie Runde / „Resi, was würdest du tun?“ / der Zug des Computerspielers wird hervorgehoben (Ansage, Tausch, Drücken, Karte); der Stand ändert sich nicht. |
| 15 | Fehlerfälle / unbekannte Übung oder ID, alte Version, unerlaubter Zug, Zug nach Ende, Tipp ohne eigenen Zug / 404, 409, 422, 422, 422; Meldung auf Deutsch, Stand unverändert. |
| 16 | Server nicht erreichbar oder Stand verloren / Übung öffnen / Meldung mit „Nochmal versuchen“ bzw. neue Übung. |
| 17 | Handybreite 390 px / alle Ansichten / kein seitliches Scrollen, Umschalter und Verzeichnis erreichbar. |

### Ausführen und testen
Wie im README; `./test.sh` (pytest, vitest, Typprüfung, Build). Die bestehenden Frontend-Tests beginnen am
Tisch und setzen dafür künftig `#spielen` im Test-Setup; ihre Prüfungen bleiben unverändert.

## 2. Architektur

```mermaid
flowchart LR
  subgraph FE[Frontend]
    App[App: Adresse und Haken]:::changed
    Lesson[Lehrbuch: chapters, figures]:::new
    Quiz[Quiz]:::new
    Stube[Stube: Spieltisch]:::changed
    Forms[Spielformen]:::new
    useGame[useGame: Quelle wählbar]:::changed
  end
  subgraph BE[Backend]
    routes[api/routes]:::changed
    games[games/service]:::changed
    training[training: Übungen]:::new
    cego[cego: Regeln]
    bot[smart_bot]
  end
  App --> Lesson & Quiz & Stube
  Stube --> Forms
  Stube --> useGame --> routes
  routes --> games & training
  training --> cego
  games --> cego & bot
  classDef new fill:#cfe8cf,stroke:#2f6b46,color:#000
  classDef changed fill:#ffe39a,stroke:#8f6a12,color:#000
```

```mermaid
sequenceDiagram
  participant U as Du
  participant F as Frontend
  participant T as training
  participant E as Regel-Engine
  U->>F: #training/5/uebung
  F->>T: POST /api/training {exercise: "leger"}
  T->>E: festen Zustand aufbauen
  T-->>F: view + lesson
  U->>F: zwei Karten behalten
  F->>T: POST /api/training/{id}/actions
  alt erwarteter Zug
    T->>E: apply
    T-->>F: neue view + lesson
  else anderer Zug
    T-->>F: 422 mit Resis Erklärung
  end
```

### Schnittstellen
| Anfrage | Ergebnis |
|---|---|
| `POST /api/training` `{exercise}` | `exercise`: `stich`, `leger`, `runde` |
| `GET /api/training/{id}` | aktueller Stand |
| `POST /api/training/{id}/actions` | Zug wie bei `/api/games/{id}/actions` |
| `GET /api/games/{id}/hint` | `{action}` aus `smart_bot.choose` mit eigenem, festem Zufall (ändert das Spiel nicht) |

Antwort wie bei `/api/games`, dazu
`lesson: {say, step, steps, done, expected}`; `expected` ist der hervorzuhebende Zug oder `null`.

### Datenmodell
Eine Übung ist eine Liste von Schritten: erwartete Züge, Resis Text, Rückmeldungen je Fehlerart. Der Zustand
hat das Format von `cego/game.py:new_game`. Die erste Runde ist eine feste Verteilung (Hand und Leger aus
Kapitel 4 der Storyline) mit fest gespeicherter Zugfolge aller vier Spieler. Die Zugfolge wird einmal mit
Engine und `smart_bot` erzeugt, so geprüft, dass du mindestens 40 Punkte holst und alle fünf Momente
vorkommen, und als Daten abgelegt.

### Dateien
| Datei | Änderung |
|---|---|
| `backend/app/training/{__init__,exercises,service}.py` | neu: Daten der Übungen; Anlegen, Lesen, Ziehen |
| `backend/app/api/routes.py` | vier Routen |
| `backend/app/games/service.py` | `hint(game_id)` |
| `backend/tests/test_training.py` | neu |
| `frontend/src/App.tsx` | Startseite, Adresse, Haken |
| `frontend/src/components/Stube.tsx` | neu aus bisherigem `App.tsx`: Tisch für Partie, Übung, freie Runde |
| `frontend/src/components/{Lesson,Quiz,Resi,Forms,figures}.tsx`, `chapters.tsx`, `quizzes.ts` | neu (Texte und Grafik aus dem Spike) |
| `frontend/src/useGame.ts` | Quelle (Partie, Übung, freie Runde) mit eigenem Schlüssel; Replay endet beim Verlassen; Tipp |
| `frontend/src/api.ts` | `Lesson`, `germanName` |
| `frontend/src/components/{Wall,Hand,Dialog}.tsx`, `style.css` | Plätze für Training, Hervorhebung, Tastatur, Stile |
| `frontend/test/{setup.ts,server.ts,training.test.tsx}` | Start am Tisch, Übungsantworten, neue Tests |
| `docs/architecture.md`, `README.md` | Training und API ergänzen |

Zu lesen: `specs/training/storyline.md`, `docs/regeln-simonswald.md`, `cego/{game,views,play,exchange}.py`.

Keine neuen Abhängigkeiten, keine Datenmigration, bestehende Endpunkte bleiben unverändert.

### Bau in vier Scheiben
1. Navigation, Lehrbuch, Spielformen, Kartennamen (Beispiele 1–7, 17)
2. Quizze (8, 9)
3. Übungen Stich und Leger (10–12, 15, 16)
4. Erste Runde, freie Runde, Tipp (13, 14)

### Verworfen
- **Übungen nur im Frontend:** Das Frontend müsste die Regeln kennen.
- **Geführte Runde mit live ziehenden Bots:** Eine andere Karte von dir ändert den Verlauf, Resis Momente
  wären nicht planbar.
- **Router-Bibliothek:** Vier Adressen schafft `location.hash`.

## 3. Risiken und offene Punkte
| Punkt | Empfehlung |
|---|---|
| Ratschläge „wann spiele ich was“ stehen nicht im Regelwerk. | Als Faustregel gekennzeichnet lassen; mit einem Simonswälder Spieler prüfen. |
| Lehrtexte wiederholen Regelwerte; ändert sich eine Regel, müssen sie mit. | In Kauf nehmen; das Regelwerk ist selten in Bewegung. |
| Die erste Runde ist stur: nur eine Karte je Zug. | So lassen (wie vereinbart); frei spielt man direkt danach. |
| Die Annahmen mit (?) im Regelwerk werden so gelehrt. | Beibehalten. |
| Stände liegen im Arbeitsspeicher. | Wie beim Spiel; Beispiel 16 fängt es ab. |
