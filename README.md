# zego-game

Cego, the tarot game from the Black Forest, played in the browser against three computer players: 12 rounds with bidding, all games and scoring.

- `docs/architecture.md` – design and current state
- `docs/regeln-simonswald.md` – the rules (German)

## Run

Backend (Python 3.13 or newer, [uv](https://docs.astral.sh/uv/)):

```sh
cd backend
uv venv
uv pip install fastapi uvicorn pytest httpx
.venv/bin/uvicorn app.main:app --reload
```

Frontend, in a second terminal:

```sh
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## Training

The app opens on a start page: **Training** (`#training/N`, a textbook of 12 chapters) or **Spielen** (`#spielen`).
At the table, **Spielformen** lists all games at a glance. Two chapters have a quiz and two an exercise at the table (`#training/N/uebung`); the last chapter has a guided first round and then a free round with Resi's hint, see `specs/training/spec.md`.

## Test

After the setup above, one command runs all tests (backend and frontend), the type check and the build:

```sh
./test.sh
```

The phone layout needs a real browser and is checked separately, with the dev server running:

```sh
uv run --with playwright playwright install chromium   # once
uv run --with playwright python tools/check_layout.py
```
