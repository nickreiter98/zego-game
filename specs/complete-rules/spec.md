# Complete Cego rules: a full 12-round game

## Problem
The app plays only a skeleton (Fort/Solo, Cego exchange, one round). The user wants to play a complete game against the three computer players: all rounds, Reizen, all contracts and points.

## Sources
- `docs/regeln-simonswald.md` is binding, including the assumptions marked (?). Do not edit its rules.
- Branch `cego-engine` holds a complete JavaScript engine and tests (`git show cego-engine:src/engine/<file>.mjs`, `test/`). Port it to `backend/app/cego/`. Where it and the rulebook disagree, the rulebook wins; report the difference.

## Non-goals
Multiplayer, database (games stay in memory), 3 or 5 players, penalties for violations (illegal moves are impossible), taking back the Halbe card, choosing the number of rounds, browsing old tricks beyond the last one.

## Decisions
- A game is exactly 12 rounds. The dealer rotates counter-clockwise each round; round 1 is dealt by seat 3, so you (seat 0) are Vorhand. Scores add up (every round sums to zero). Highest total after round 12 wins; equal totals share the place.
- Server stays authoritative; the frontend knows no rules. `cego/` stays pure; rounds and totals live in `games/` (or a pure match module in `cego/`).
- `view_for` never leaks: other hands, the blind, the declarer's discarded cards, the cards found in the blind. Public: cards laid open, the open hand in Bettelmord/Piccolomord (after the declarer's first card), the announced Ulti card.
- Bots decide from their own view only. They bid according to their hand (Solo, Solo-Ulti, Gegensolo, special games, raising, Räuber), choose a sensible exchange and follow simple trick tactics (partners give points to a winning partner, win cheaply, keep high cards; Bettel/Piccolo and Räuber players avoid tricks).
- UI is in German, in the existing Stube style, and works on phones as today.

## Contract
`POST /api/games`, `GET /api/games/{id}`, `POST /api/games/{id}/actions` as today (404/409/422 unchanged).
New: `POST /api/games/{id}/rounds` `{version}` deals the next round; 422 if the round is not finished or round 12 is over.

Action types: `fort, solo, soloUlti{ulti}, gegensolo, bettel, piccolo, bettelmord, piccolomord, gut, hoeher, selbst, spielen, raeuber, behalten{cards, shown}, druecken{card}, karte{card}`. The frontend only offers what `view.legal_actions` lists.

The view adds what the UI needs: dealer, vorhand, round (1-12), totals, history (per round: contract, declarer, payments), bidding level/holder, contract (kind, name, factor, declarer, ulti, gegensolo), shown cards, open hand, last trick, result (per contract kind, always with `payments` per seat), game_over. The exact shape is the implementer's choice.

## UI states
1. Bidding: a button per legal action with German label (with the name and factor of the game being bid, e.g. "Höher: eine Halbe"); each player's announcement as a speech bubble; the current bid and holder stay visible.
2. Exchange: pick the cards to keep and, where needed, the card(s) to lay open; only legal choices can be confirmed; then discard if the game requires it. A short text says what to do.
3. Play: contract and declarer always visible; open cards and open hand visible; only legal cards playable; "Letzter Stich" can be looked at.
4. Round end: what was played, who won, points (or tricks / Räuber points per seat), Fach × factor, Ulti bonus, payment per player, button "Nächste Runde".
5. Score sheet (slate/plaque): round number "x/12", dealer marked, totals always visible, history per round.
6. Game end after round 12: final ranking and "Neues Spiel".
Reloading the page resumes the running game (game id kept in sessionStorage); an unknown id starts a new game. This replaces the old won/lost record.

## Acceptance examples
Backend (given / when / then):
1. New game: round 1, dealer 3, you are Vorhand, 11 cards each, 10 in the blind, totals 0.
2. Trick rules: must follow suit (trumps included); if unable must trump; else any card; no need to overtrump. Herz/Karo 1 beats 4; any Bild beats any Leere.
3. All "fort" (solo round and special round) → Vorhand must hold "Cego"; others say gut or raise one step, holder answers selbst or gut; the last one may raise once more. Only contracts the hand can fulfil are offered.
4. Each of the 7 ladder games performs its exchange as in the table (cards kept, laid open, discarded); every hand has 11 cards when play starts.
5. Halbe: the discard must be one of the cards found in the blind. Two Leere (same/different suits): discard may be any blind card, trumps allowed.
6. Open cards never win a trick. With one, it opens trick 1. With two, declarer leads tricks 1 and 2 and trick 3 is led by the winner with the higher card (tie: Kreuz > Pik > Herz > Karo).
7. Solo: blind unseen, counts for the soloist only if they take a trick. Solo-Ulti beats Solo and allows no Gegensolo. The Ulti card is held back while another card is legal.
8. Gegensolo: offered after a plain Solo from the right of the soloist; then bidding without the soloist, the caller as holder; factor +1.
9. Special games: a higher one outbids a lower one. Bettel = no trick, Piccolo = exactly one; values 30/40/60/80.
10. Räuber: only Vorhand, only if nobody raised. Blind stays. Most points pays 30 to each; declarer pays double (also on a tie); Jungfrau doubles; two non-declarers tied each pay 30 to each non-loser.
11. Scoring (value per opponent): Halbe lost with 34 = 20; Eine won with 41 = 20; Solo lost with 34 = 10; Solo won with 45 = 20; no trick = 8 Fach; declarer takes all tricks = 8 Fach won; fewer than 40 points is lost.
12. Solo-Ulti: 1er/2er/3er add +50/+30/+20 per opponent if it wins the last trick, otherwise the same amount is subtracted, independent of the Solo result.
13. After a round, "rounds" deals the next one with the dealer moved on; totals carry over and sum to 0. Before the round ends → 422.
14. After round 12 `game_over` is true and another round → 422.
15. Edge cases: stale version → 409; illegal action → 422 and state unchanged; view leaks nothing hidden in any phase.
16. Simulation: at least 200 full 12-round games finish without error with the real bots in all seats. Every contract kind also occurs and scores correctly in a simulation with random bidding (test-only). The real bots never bid recklessly just to create variety.
17. Bot quality: over a seeded set of rounds, the new bots clearly outscore random-move bots, and they sometimes raise, call Solo and pass.

Frontend (vitest):
18. Bidding buttons follow `legal_actions`; announcements appear.
19. Exchange with laid-open cards (e.g. Halbe): choose, confirm, discard.
20. Round end shows breakdown and payments; "Nächste Runde" deals round 2 with updated totals.
21. After round 12 the ranking and "Neues Spiel" appear.
22. Reload resumes the running game.

## How to run and test
Run as in the README. Tests: add one command at the repo root (e.g. `./test.sh`) that runs backend pytest, frontend tests and the build; document it in the README. Tests use seeds or prepared states, never chance. Update `docs/architecture.md` (current state, API).
