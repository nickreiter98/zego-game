# Cego online: architecture

Goal: play Cego in the browser against three computer players or with friends.

## Layers

```
frontend/  React + Vite + TypeScript     shows views, sends actions
    │      HTTP/JSON
backend/app/
  api/      routes, request schema, error codes
  accounts/ registration, sessions, mail links
  games/    solo games (in memory)
  tables/   games with others: lobby, seats, turn limits, stored move by move
  bots/     computer players
  cego/     pure rules engine, no web code
  db/       SQLite: accounts, tables, moves, results
```

Each layer only uses the ones below it.

## Decisions

1. **The server is authoritative.** It shuffles, checks the rules and lists the legal actions. The frontend has no rules of its own.
2. **Every state leaves through `view_for(state, seat)`.** Other hands and the blind never reach the browser.
3. **A seat is a human or a bot.** Both get the same view and legal actions, so bots cannot cheat and friends can take their seats.
5. **Each player is seat 0 in their own browser.** `tables/rotate.py` turns views and events, so the frontend
   needs no other idea of "you".
4. **`apply(state, action) -> (state, events)`** returns a new state. The frontend replays the events; at shared
   tables server-sent events push the same ones.

## Frontend

`App.tsx` reads the address (`location.hash`): start page, textbook (`#training/N`) or table (`#spielen`). No
reading or exercise status is stored. The textbook (`chapters.tsx`, `components/{Lesson,figures}.tsx`) is static and
only loads the card list. Quizzes (`quizzes.ts`, `components/Quiz.tsx`, at `#training/N/uebung`) run in the browser;
the question reached is kept in `sessionStorage`. The table (`components/Stube.tsx`) is the only place that creates a game. Leaving it ends
a running replay; coming back reads the game from the server.

Table exercises (`Stube.tsx` with a source from `useGame.ts`) are the same table fed by `/api/training`. The backend
package `training/` holds them as data (`exercises.py`) and runs them with the rules engine (`service.py`); the answer
is that of a game plus `lesson`. `lesson.expected` is the move to highlight (guided round only, else `null`).

The guided first round (`runde`, `#training/11/uebung`) starts after the Leger exchange. The other hands and all 44
cards in order of play are stored data; after your card the others play theirs from that list, so Resi's moments
always come. It ends with the usual `result`. The free round (`#training/11/frei`) is a normal game whose id is kept
under its own key; only there the table offers the hint. Its suggestion is what `smart_bot` would do from your view.

## API

| Request | Result |
|---|---|
| `GET /api/cards` | the 54 cards with image paths |
| `POST /api/games` | new game of 12 rounds, you are seat 0 |
| `GET /api/games/{id}` | your current view |
| `POST /api/games/{id}/actions` | your action, then the bots move until it is your turn |
| `POST /api/games/{id}/rounds` | `{version}`: deals the next round |
| `GET /api/games/{id}/hint` | `{action}` a computer player would take for you; changes nothing |
| `POST /api/training` | `{exercise}` (`stich`, `leger`, `runde`): a new exercise |
| `GET /api/training/{id}` | its current state |
| `POST /api/training/{id}/actions` | a move; only the expected one goes on, any other gets Resi's explanation (422) |

Game responses are `{id, version, events, view}`.
An action is `{version, type, card?, cards?, shown?, ulti?}` with a `type` taken from `view.legal_actions`:
`fort, solo, soloUlti{ulti}, gegensolo, bettel, piccolo, bettelmord, piccolomord, gut, hoeher, selbst, spielen, raeuber, behalten{cards, shown}, druecken{card}, karte{card}`.
Errors: 404 unknown game or exercise, 409 outdated `version`, 422 illegal action (also: round still running, game over,
exercise done, hint without your turn).

Phases: `bid → keep → discard → play → done`. Solo, special games and Räuber go from `bid` straight to `play`.
Bidding has the stages `solo → gegensolo` or `solo → sonder → steigern → ansage`.

The view holds only what the seat may see: its hand, hand sizes, `dealer`, `vorhand`, `bidding` (holder, level, factor, announcements),
`contract`, `shown` (cards laid open and still in the hand), `laid_open` (also those already played), `open_hand`, `trick`, `last_trick`, `tricks_won`, `result`
(per kind of contract, always with `payments` per seat), `round`, `totals`, `history` and `game_over`.

## Accounts

`specs/multiplayer/spec.md` has the rules and the API (`/api/auth/*`, `/api/me`). Passwords are Argon2id hashes;
session and mail tokens are random and stored as SHA-256 hashes. Changes are accepted as JSON only, which a
foreign page cannot send. The database is created on first use, so solo play and training never touch it.
The pages are in `frontend/src/account/`. Solo games know nothing about accounts.

On AWS the database is on its own volume with daily snapshots and mail goes through SES
(`infra/data.tf`, `infra/mail.tf`).

## Tables

`tables/service.py` keeps running tables in memory behind one lock and writes every move to the database; a
table is rebuilt from its secret seed and the moves. A clock task (`main.py`, twice a second) applies the turn
limits and lets bots play for who is away. This needs **one server process**. The browser side is
`frontend/src/tables/` (lobby, waiting room) and the live part of `useGame.ts`. Rules and API:
`specs/multiplayer/spec.md`. History and ranking (`tables/records.py`) are computed from the stored results.

## Engine

| Module in `cego/` | Content |
|---|---|
| `rules.py` | ladder, special games, values |
| `bidding.py`, `exchange.py`, `play.py`, `scoring.py` | one part of a round each |
| `game.py`, `views.py` | the round as a state machine, and what a seat sees |
| `match.py` | 12 rounds, the dealer moving on, totals and history |

`bots/smart_bot.py` decides from a view alone; `random_bot.py` is the yardstick in its test.

## Current state

The complete rules of [regeln-simonswald.md](regeln-simonswald.md), including its marked assumptions, are playable against three computer players.
Games live in memory: a server restart loses them. The browser keeps the game id for the tab, so a reload resumes.
With an account, up to four people play at one table.
Not built: penalties for violations, taking back the Halbe card, browsing old tricks beyond the last one.

## Next steps

1. Stronger bots (they remember no played cards).

None of these should need changes to the rules engine.
