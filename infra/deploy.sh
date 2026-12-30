#!/bin/sh
# Updates the running server through SSM: pull main, rebuild, prune old images.
set -eu
cd "$(dirname "$0")"
me=deploy
. ./remote.sh

server
remote 'set -e; export HOME=/root; cd /opt/cego; git pull --ff-only origin main; docker compose up -d --build; docker image prune -f; docker builder prune -f --filter until=168h'
