# Spec: Die Schwarzwälder Stube (`stube-table`)

## Problem
The Cego frontend is a bare skeleton. Players should feel they sit at a table in a Black Forest inn, while the game stays easy to read and play.

## Non-goals
- New rules: no bidding up, special games, payouts, dealer or dealer marker. The engine's reduced rules (Fort, Solo, Cego) stay.
- Smarter bots, multiplayer, persistence.
- Deleting old files (`src/template.html`, `cego.html`, `prototype/`) or branches.

## Decisions
- React + TypeScript in `frontend/`. No new runtime dependencies, no downloaded fonts, images or audio. Card faces are `assets/pixel_cards/`, served by the backend.
- The server stays authoritative: the frontend contains no game rules.
- **The look of the spike is approved.** Its art and styling (landscape drawing, portraits, clock, card back, palette, layout, sound recipes) are reproduced faithfully and may be taken over from the spike. State handling and event replay are rebuilt test-first.
- German UI. Seats counter-clockwise: 0 "Du" (bottom), 1 Resi (right), 2 Bärbel (top), 3 Xaver (left).
- Only backend change: the order of a hand.

## Screen
| Area | Content |
|---|---|
| Wall | sign "Cego / Schwarzwälder Stube", cuckoo clock (bird on each new deal), window with animated dusk landscape, fog and snow, red gingham curtains |
| Slate | tricks per player as tally strokes, "Du: n gewonnen · m verloren" for this browser session, buttons "Neues Spiel" and "Ton an/aus" |
| Table | oval felt, portraits with name, face-down cards matching the card count, "spielt" badge on the declarer, Leger with its count, contract line, trick in the middle (each card towards its player) |
| Bottom | prompt with action buttons, own hand as a fan |

## UI states
| State | Prompt | Controls |
|---|---|---|
| loading | "Die Stube wird eingeheizt …" | none |
| dealing | "Es wird gegeben …" | disabled |
| bots moving | empty | disabled |
| bid | "Deine Ansage:" | Fort, Solo |
| keep | "Wähle 2 Karten, die du behältst." | Behalten, enabled with exactly 2 picked |
| discard | "Drücke eine Karte." | hand |
| play | "Du bist am Zug." | legal cards; others dimmed |
| done | result plaque | "Neue Runde", "Tisch ansehen" (then "Neue Runde" in the prompt) |
| error | the server's message | see below |

Movement: deal from the Leger to the seats; a played card flies from its player to the trick; a finished trick flies to the winner; bids show as speech bubbles. Events are shown one after another in the server's order.

## Acceptance examples
1. **Hand order.** Given a hand with Truck07, Gstiess, Herz-04, Herz-01, Kreuz-07, Kreuz-Hanor, then it is listed Gstiess, Truck07, Kreuz-Hanor, Kreuz-07, Herz-01, Herz-04. After taking the Leger the same order applies.
2. **New game.** When the page opens, then 11 own cards are face up, each bot shows 11 backs, the Leger shows 10, and the prompt is "Deine Ansage:".
3. **Cego.** Given you say Fort and all bots pass, then the contract reads "Cego · du spielst". When you pick 2 cards and press "Behalten", you hold 12 cards. When you click one, you hold 11 and play starts.
4. **Keep limit.** Given 2 cards are picked, when you click a third, then the first pick is dropped and 2 stay picked. With 0 or 1 picked, "Behalten" is disabled.
5. **A bot's Solo.** Given a bot says Solo, then its bubble appears, the line reads "Solo · <name> spielt", that portrait has the badge, and the bots play until it is your turn.
6. **Following suit.** Given a card is not in `legal_actions`, when you click it, then nothing is sent and the card is dimmed.
7. **Double click.** Given you click a legal card twice quickly, then exactly one action is sent.
8. **Trick.** Given the fourth card lands, then the trick goes to the winner, the table is empty and the winner's tally grows by one.
9. **Result.** Given you declared and have 44 points, then the plaque says "Gewonnen!" and "Du hast 44 von 79 Punkten." and "gewonnen" rises by 1. Given a bot declared and lost, it counts as your win; given it won, as your loss.
10. **Backend down.** Given the backend is not running, then a readable German message and "Nochmal versuchen" appear; once it runs, the button starts a game.
11. **Outdated state.** Given an action gets 409, then the current game is loaded again, the message is shown and you can continue. For 404 (server restarted) "Neues Spiel" starts over.
12. **Hidden cards.** At no time are other hands or the Leger's faces in the page.
13. **Mute.** Given "Ton aus", when the page is reloaded, then it is still muted and no sound plays.
14. **Reduced motion.** Given the system asks for reduced motion, then no flights, snow, fog or pendulum move, and a full game can still be played.
15. **Phone.** At 390×844 and 390×700 there is no page scrolling, and all own cards, including a 12-card hand, are fully visible.
16. **Desktop.** At 1440×900 and 1512×726 the same holds, and no seat covers a card in the trick.
17. **Keyboard.** A whole game can be played with Tab and Enter; focus is visible. While the result plaque is open, focus stays inside it.

## Data and API
Unchanged, see `docs/architecture.md`.

## What the spike faked or skipped
- No frontend tests. 409/404 recovery (11) and the focus trap (17) are not built.
- Not verified: sounds, reduced motion, keyboard, a bot's Solo, phone after the last spacing change.

## Tests
New dev dependencies (downloaded from the npm registry): `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`; script `npm test`. The server is faked in frontend tests. Examples 1 is a `pytest` test; 2–11 and 13 are `vitest` tests; 12 and 14–17 are checked in the browser (12 also by the existing API test).

## Run and test
```sh
cd backend && .venv/bin/uvicorn app.main:app     # :8000
cd frontend && npm run dev                       # http://localhost:5173
cd backend && .venv/bin/pytest
cd frontend && npm test && npm run build
```
