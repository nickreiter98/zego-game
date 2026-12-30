#!/bin/sh
# Opens or closes registration (and with it "Passwort vergessen") on the running server.
# The choice is kept on the data volume, so a replaced server keeps it.
set -eu
cd "$(dirname "$0")"
me=registration
. ./remote.sh

case ${1:-} in
    open) mailer=ses ;;
    close) mailer=off ;;
    *) echo "usage: registration.sh open|close" >&2; exit 2 ;;
esac
server

guard=
if [ "$mailer" = ses ]; then
    production=$(aws sesv2 get-account --region "$region" --query ProductionAccessEnabled --output text)
    [ "$production" = True ] ||
        echo "registration: SES is in the sandbox, mail only reaches verified addresses" >&2
    # Not with a privacy policy that still has [placeholders].
    guard="if grep -qE '[[][A-Z]' frontend/src/account/LegalPages.tsx; then echo fill in the legal pages first >&2; exit 1; fi; "
fi

remote "set -e; export HOME=/root; cd /opt/cego; ${guard}mountpoint -q /data; echo CEGO_MAILER=$mailer >/data/mail.env; sed -i /^CEGO_MAILER=/d .env; cat /data/mail.env >>.env; docker compose up -d"
