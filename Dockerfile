FROM node:24-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.ts frontend/tsconfig.json ./
COPY frontend/src src
# Type check and tests run in test.sh, not here.
RUN npx vite build

FROM ghcr.io/astral-sh/uv:0.12 AS uv

FROM python:3.13-slim
COPY --from=uv /uv /usr/local/bin/uv
WORKDIR /srv/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN UV_PYTHON_DOWNLOADS=never uv sync --frozen --no-dev --no-cache
COPY backend/app app
COPY build.py /srv/
COPY docs/input/cego_defintitionen.xlsx /srv/docs/input/
COPY assets/pixel_cards /srv/assets/pixel_cards
COPY --from=frontend /frontend/dist /srv/frontend/dist
# The accounts database. No new accounts until mail can be sent (specs/multiplayer).
RUN mkdir /data && chown nobody /data
ENV CEGO_DB=/data/cego.db CEGO_MAILER=off
USER nobody
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --start-interval=1s \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/cards', timeout=2)"]
# One worker: the games live in the memory of the process.
# Only Caddy reaches port 8000, so its X-Forwarded-For is the client (rate limits).
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips", "*", "--timeout-graceful-shutdown", "3"]
