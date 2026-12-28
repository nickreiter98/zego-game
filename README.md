# zego-game

Cego, das Tarockspiel aus dem Schwarzwald, nach Simonswälder Regeln.

- `docs/regeln-simonswald.md` – das Regelwerk mit Quellen und offenen Punkten
- `src/engine/` – die Regel-Engine (ohne Abhängigkeiten, ohne Oberfläche)
- `cego.html` – Austeil-Seite, gebaut mit `python3 -I build.py`

```sh
node --test                              # Tests
node tools/simulate.mjs 7                # Zufallspartie mit Seed 7 mitlesen
node tools/simulate.mjs --spiel halbe    # auch: cego, eine, zweiLeere, zweiVerschiedene, eineLeere,
                                         # geiss, solo, ulti, raeuber, bettel, piccolo, …mord
```

Die Engine benutzen:

```js
import { newGame, legalActions, apply } from './src/engine/game.mjs';

let state = newGame({ seed: 1 });
while (state.phase !== 'done') state = apply(state, legalActions(state)[0]);
console.log(state.contract, state.result);
```
