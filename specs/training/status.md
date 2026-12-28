# training: status

- Phase: 8 (risk check); built, independently tested, main unchanged at 3dec19e; waiting for the user to check texts before the PR
- Task type: backend and UI (proposal first, then UI spike)
- Base commit: 3dec19e (main with the complete game)
- Branch: feat/training
- Run: `cd backend && .venv/bin/uvicorn app.main:app`, `cd frontend && npm run dev`; test: `./test.sh`
- Open questions: user to check self-written quiz and Resi texts
- Approved: spec.md revision 1 (also push and PR without asking if nothing is open)
- Risks: chapter 5 card script still to be generated with the engine
