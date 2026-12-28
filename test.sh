#!/bin/sh
# All checks: backend tests, frontend tests, type check and build. Setup: see README.
set -e
cd "$(dirname "$0")"
(cd backend && .venv/bin/pytest -q)
(cd frontend && npm test && npm run build)
