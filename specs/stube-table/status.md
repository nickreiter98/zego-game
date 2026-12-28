# stube-table: status

- Phase: 5 (implement), spec approved
- Base commit: d5844d7 (origin/main)
- Branches: feat/stube-table; spike/stube-table, tag spike-stube-table-approved
- Worktree: .claude/worktrees/concurrent-painting-crayon
- Run: `cd backend && .venv/bin/uvicorn app.main:app`; `cd frontend && npm run dev`
- Test: `cd backend && .venv/bin/pytest`; `cd frontend && npm test && npm run build`
- Open questions: cleanup of old files and branches is outside this spec
