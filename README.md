# zego-game

Cego, the tarot game from the Black Forest, played in the browser against three computer players.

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

## Test

```sh
(cd backend && .venv/bin/pytest)
(cd frontend && npm test && npm run build)
```
