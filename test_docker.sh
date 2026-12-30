#!/bin/sh
# Acceptance examples 1-7 of specs/docker/spec.md, and accounts (specs/multiplayer). Needs a running Docker.
# Ports: HTTP_PORT (default 80) and HTTPS_PORT (default 443).
# Uses its own compose project and ignores .env, so a deployment is never touched.
set -u
cd "$(dirname "$0")"
export HTTP_PORT="${HTTP_PORT:-80}" HTTPS_PORT="${HTTPS_PORT:-443}"
unset DOMAIN CEGO_MAILER CEGO_BASE_URL
HTTP="http://localhost:$HTTP_PORT"
HTTPS="https://localhost:$HTTPS_PORT"
TMP=$(mktemp -d)
failed=0

compose() { docker compose -p cego-test --env-file /dev/null "$@"; }
cleanup() { compose down -v --rmi local --remove-orphans >/dev/null 2>&1; rm -rf "$TMP"; }
trap cleanup EXIT
trap 'exit 1' INT TERM

status() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$@"; }
check() { # name, command...
    name=$1; shift
    if "$@" >"$TMP/log" 2>&1; then echo "ok   $name"
    else echo "FAIL $name"; tail -n 20 "$TMP/log"; failed=1; fi
}
wait_for() { # url, curl options...
    for _ in $(seq 30); do [ "$(status "$@")" != 000 ] && return 0; sleep 1; done
    return 1
}

test_1_up_and_healthy() {
    compose up -d --build || return 1
    for _ in $(seq 60); do
        health=$(docker inspect -f '{{.State.Health.Status}}' "$(compose ps -q cego)")
        [ "$health" = healthy ] && break
        sleep 1
    done
    echo "cego: $health"; compose ps
    [ "$health" = healthy ] && [ "$(compose ps --status running --services | sort | tr '\n' ' ')" = "caddy cego " ]
}

test_2_start_page_and_linked_files() {
    wait_for "$HTTP/" || return 1
    [ "$(status "$HTTP/")" = 200 ] || return 1
    links=$(curl -s "$HTTP/" | grep -oE '(src|href)="/[^"]*"' | cut -d'"' -f2)
    echo "$links" | grep -q '\.js$' && echo "$links" | grep -q '\.css$' || { echo "links: $links"; return 1; }
    for link in $links; do
        [ "$(status "$HTTP$link")" = 200 ] || { echo "$link"; return 1; }
    done
}

test_3_cards_images_new_game() {
    curl -s "$HTTP/api/cards" >"$TMP/cards"
    images=$(grep -oE '"img":"[^"]*"' "$TMP/cards" | cut -d'"' -f4)
    [ "$(echo "$images" | wc -l | tr -d ' ')" = 54 ] || { echo "not 54 cards"; return 1; }
    for img in $images; do
        [ "$(status "$HTTP$img")" = 200 ] || { echo "$img"; return 1; }
    done
    [ "$(status -X POST "$HTTP/api/games")" = 200 ]
}

test_4_not_found() {
    for path in /api/games/unbekannt /gibt-es-nicht; do
        code=$(curl -s -o "$TMP/body" -w '%{http_code}' "$HTTP$path")
        echo "$path $code $(cat "$TMP/body")"
        [ "$code" = 404 ] && grep -q '^{"detail":' "$TMP/body" || return 1
    done
}

test_5_port_8000_not_published() {
    ports=$(docker inspect -f '{{json .HostConfig.PortBindings}}' "$(compose ps -q cego)")
    echo "cego ports: $ports"
    [ "$ports" = "{}" ] || return 1
    # Another program on the host may own port 8000; only probe it if it is free.
    if command -v lsof >/dev/null && lsof -nP -iTCP:8000 -sTCP:LISTEN >/dev/null; then
        echo "port 8000 is used by another program, not probed"
    else
        [ "$(status http://localhost:8000/)" = 000 ]
    fi
}

test_6_not_root() {
    uid=$(compose exec -T cego awk '/^Uid:/ {print $2}' /proc/1/status)
    echo "uid of PID 1: $uid"
    [ -n "$uid" ] && [ "$uid" != 0 ]
}

test_7_https_on_localhost() {
    DOMAIN=localhost compose up -d || return 1
    # -k: Caddy's internal certificate is not trusted by the host.
    wait_for -k "$HTTPS/" || return 1
    for _ in $(seq 30); do [ "$(status -k "$HTTPS/")" = 200 ] && break; sleep 1; done
    [ "$(status -k "$HTTPS/")" = 200 ] || return 1
    redirect=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$HTTP/")
    echo "redirect: $redirect"
    case $redirect in 30[18]" https://localhost"*) ;; *) return 1 ;; esac
}

test_8_accounts() {
    form='{"username":"Docker","email":"docker@example.com","password":"sehr-geheim-123","first_name":"a","last_name":"b","street":"c","house_number":"1","postal_code":"12345","city":"d","country":"DE","accepted":true}'
    register() { status -X POST -H 'Content-Type: application/json' -d "$form" "$HTTP/api/auth/register"; }
    wait_for "$HTTP/" || return 1
    closed=$(register); echo "without mailer: $closed"
    [ "$closed" = 503 ] || return 1
    CEGO_MAILER=log compose up -d || return 1
    for _ in $(seq 30); do open=$(register); case $open in 000 | 502) sleep 1 ;; *) break ;; esac; done
    echo "with log mailer: $open"
    # The database is written as nobody, and the mail shows up in the log.
    [ "$open" = 202 ] && compose logs cego | grep -q '#bestaetigen/'
}

# The live updates of a table must pass Caddy at once, not when the stream ends.
test_9_live_stream_through_caddy() {
    token=$(compose logs cego | grep -oE '#bestaetigen/[A-Za-z0-9_-]+' | tail -1 | cut -d/ -f2)
    post() { curl -s -b "$TMP/jar" -c "$TMP/jar" -H 'Content-Type: application/json' -d "$2" "$HTTP/api/$1"; }
    post auth/verify "{\"token\":\"$token\"}"
    post auth/login '{"login":"Docker","password":"sehr-geheim-123"}' >/dev/null
    code=$(post tables '{"rounds":4}' | cut -d'"' -f4)
    post "tables/$code/start" '{}'
    curl -s -N -b "$TMP/jar" --max-time 5 "$HTTP/api/tables/$code/stream" >"$TMP/stream"
    head -c 200 "$TMP/stream"
    grep -q '^data: {"id"' "$TMP/stream"
}

check "1 up, cego healthy" test_1_up_and_healthy
[ "$failed" = 0 ] || { compose logs --tail 20; exit 1; }
check "2 start page and linked files" test_2_start_page_and_linked_files
check "3 54 cards, images, new game" test_3_cards_images_new_game
check "4 404 as JSON" test_4_not_found
check "5 port 8000 not published" test_5_port_8000_not_published
check "6 app not root" test_6_not_root
check "8 accounts closed by default, open with a mailer" test_8_accounts
check "9 live stream passes Caddy" test_9_live_stream_through_caddy
check "7 HTTPS and redirect" test_7_https_on_localhost
exit $failed
