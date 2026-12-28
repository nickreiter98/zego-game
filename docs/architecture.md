# Cego online: architecture

Goal: play Cego in the browser against three computer players, later with friends.

## Layers

```
frontend/  React + Vite + TypeScript     shows views, sends actions
    │      HTTP/JSON
backend/app/
  api/     routes, request schema, error codes
  games/   games, seats, storage (in memory)
  bots/    computer players
  cego/    pure rules engine, no web code
```

Each layer only uses the ones below it.

## Decisions

1. **The server is authoritative.** It shuffles, checks the rules and lists the legal actions. The frontend has no rules of its own.
2. **Every state leaves through `view_for(state, seat)`.** Other hands and the blind never reach the browser.
3. **A seat is a human or a bot.** Both get the same view and legal actions, so bots cannot cheat and friends can take their seats.
4. **`apply(state, action) -> (state, events)`** returns a new state. The frontend replays the events; WebSockets can later push the same ones.

## API

| Request | Result |
|---|---|
| `GET /api/cards` | the 54 cards with image paths |
| `POST /api/games` | new game, you are seat 0 |
| `GET /api/games/{id}` | your current view |
| `POST /api/games/{id}/actions` | your action, then the bots move until it is your turn |

Game responses are `{id, version, events, view}`. An action is `{version, type, card?, cards?}` with a `type` taken from `view.legal_actions`.
Errors: 404 unknown game, 409 outdated `version`, 422 illegal action.

Phases: `bid → keep → discard → play → done` (Solo goes from `bid` straight to `play`).

## Current state: skeleton

The rules are binding in [regeln-simonswald.md](regeln-simonswald.md). The engine covers only a part of them:

- Works: dealing, "Fort" or "Solo" (if all pass, seat 0 plays Cego), the Cego exchange, following suit, tricks, card points (40 to win).
- Missing: Gegensolo, Ulti, special games, bidding up, Räuber, open cards, payouts, changing the dealer.
- Bots play random legal cards and mostly pass.

A full JavaScript engine of the rulebook is on the branch `cego-engine` (not on `main`). It is the reference for porting the rest to `backend/app/cego/`.

## Next steps

1. Port the complete rules and their tests.
2. Better bots.
3. Play with friends: WebSocket push, lobby, invite link, seat tokens.
4. A database behind `games/`.

None of steps 2–4 should need changes to the rules engine.
