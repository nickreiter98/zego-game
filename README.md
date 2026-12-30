# zego-game

Cego, the tarot game from the Black Forest, played in the browser against three computer players: 12 rounds with bidding, all games and scoring.

- `docs/architecture.md` – design and current state
- `docs/regeln-simonswald.md` – the rules (German)

## Run

Backend (Python 3.13 or newer, [uv](https://docs.astral.sh/uv/)):

```sh
cd backend
uv sync
.venv/bin/uvicorn app.main:app --reload
```

Frontend, in a second terminal:

```sh
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## Accounts

Register, sign in and delete an account at `#konto` / `#registrieren`; playing against each other comes later
(`specs/multiplayer/spec.md`). Locally the accounts are in `backend/data/cego.db` and no mail is sent: the
confirmation and reset links appear in the server log.

| Variable | Meaning |
|---|---|
| `CEGO_DB` | database file |
| `CEGO_BASE_URL` | address used in mail links |
| `CEGO_MAILER` | `log` (default locally) or `off` (default in the container): no registration |

Block an account with `python -m app.accounts.admin block <name>` (in Docker:
`docker compose exec cego .venv/bin/python -m app.accounts.admin block <name>`).

Keep `CEGO_MAILER=off` on the public server: real mail and a backed-up data volume are still missing, and
`#impressum` and `#datenschutz` contain placeholders to fill in.

## Deployment (Docker)

On the server (Docker with Compose, ports 80 and 443 open):

1. Create a DNS A record, e.g. `cego.nick-reiter-consulting.de`, pointing to the server.
2. Clone the repository and copy `.env.example` to `.env`. Set `DOMAIN`; empty or `:80` means HTTP only. `HTTP_PORT` and `HTTPS_PORT` are optional.
3. `docker compose up -d --build`

Caddy gets and renews the certificate itself. Update with `git pull && docker compose up -d --build`.
Games live in memory: a restart ends running games. Accounts are kept in the volume `cego_data`.

Locally the same command serves the game at http://localhost (with Colima: `colima start` first).

## Deployment (AWS)

Terraform in `infra/` creates one `t4g.micro` (Debian, ARM64) in eu-central-1 and points `cego.nick-reiter-consulting.de` to it, about 11.50 USD/month without VAT. You need Terraform, the AWS CLI and credentials for the account that holds the zone.

```sh
terraform -chdir=infra init && terraform -chdir=infra apply
./infra/smoke.sh      # live check, after the first boot (several minutes)
./infra/deploy.sh     # update the server to the current main
terraform -chdir=infra destroy
```

- HTTPS only: port 80 is closed, so an explicit `http://` link does not load.
- No SSH. Admin with `aws ssm start-session --target <instance_id>`; first boot log: `/var/log/cloud-init-output.log`.
- The server builds what is on `main` of the public repository.
- The Terraform state is a local file in `infra/`; keep it, without it Terraform no longer knows the server.
- `destroy` deletes the `cego` record; the value it had before is not restored.

## Training

The app opens on a start page: **Training** (`#training/N`, a textbook of 12 chapters) or **Spielen** (`#spielen`).
At the table, **Spielformen** lists all games at a glance. Two chapters have a quiz and two an exercise at the table (`#training/N/uebung`); the last chapter has a guided first round and then a free round with Resi's hint, see `specs/training/spec.md`.

## Test

After the setup above and with Docker running, one command runs all tests (backend, frontend, type check, build, the containers and the offline infrastructure tests, which need Terraform):

```sh
./test.sh && ./test_docker.sh && ./infra/test.sh
```

Without Docker, leave out `./test_docker.sh`. If ports 80/443 are taken: `HTTP_PORT=8080 HTTPS_PORT=8443 ./test_docker.sh` (the prefix goes directly before `./test_docker.sh`).

The phone layout needs a real browser and is checked separately, with the dev server running:

```sh
uv run --with playwright playwright install chromium   # once
uv run --with playwright python tools/check_layout.py
```
