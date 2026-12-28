# training: status

- Phase: 9 (pull request): https://github.com/nickreiter98/zego-game/pull/2; the user merges
- Task type: backend and UI (proposal first, then UI spike)
- Base commit: 3dec19e (main with the complete game)
- Branch: feat/training
- Run: `cd backend && .venv/bin/uvicorn app.main:app`, `cd frontend && npm run dev`; test: `./test.sh`
- Open questions: none (user approved the added texts)
- Approved: spec.md revision 1 (also push and PR without asking if nothing is open)
- Risks: none open; the guided round replays a stored move list, checked by a test
