#!/bin/sh
# Offline tests of specs/aws-ec2/spec.md: nothing here talks to AWS.
# Examples 1-3 run in tests/infra.tftest.hcl (mocked provider); example 5 is smoke.sh.
set -u
cd "$(dirname "$0")"
INFRA=$PWD
TMP=$(mktemp -d) || exit 1
trap 'rm -rf "${TMP:?}"' EXIT
trap 'exit 1' INT TERM
failed=0

check() { # name, command...
    name=$1; shift
    if "$@" >"$TMP/log" 2>&1; then echo "ok   $name"
    else echo "FAIL $name"; tail -n 30 "$TMP/log"; failed=1; fi
}
count() { cat "$INFRA"/*.tf | grep -cE "^resource \"($1)\""; }

test_tf_files() {
    terraform fmt -check -recursive && terraform init -backend=false -input=false && terraform validate
}

test_2_no_other_access() {
    # SSM and sending mail for the server, snapshots for the lifecycle manager; contents in tests/.
    [ "$(count aws_iam_role_policy_attachment)" = 2 ] && [ "$(count aws_iam_role_policy)" = 1 ] &&
        [ "$(count aws_iam_policy_attachment)" = 0 ] || { echo "unexpected policy"; return 1; }
    [ "$(count 'aws_security_group_rule|aws_vpc_security_group_ingress_rule')" = 0 ] || { echo "extra security group rule"; return 1; }
    ! grep -nE 'managed_policy_arns|inline_policy|key_name' "$INFRA"/*.tf
}

test_3_no_other_record() {
    # cego, DKIM (three through count) and DMARC; names in tests/.
    [ "$(count aws_route53_record)" = 3 ]
}

# Renders the start script and runs it with every system command replaced by a logging stub.
boot() { # failing command or "none"
    rm -rf "${TMP:?}/boot"
    mkdir -p "$TMP/boot/bin" "$TMP/boot/etc" "$TMP/boot/opt" "$TMP/boot/tmp" "$TMP/boot/render" "$TMP/boot/dev/disk/by-id"
    [ -n "${NO_VOLUME:-}" ] || : >"$TMP/boot/dev/disk/by-id/nvme-Amazon_Elastic_Block_Store_vol0abc"
    cp "$INFRA/user_data.sh.tftpl" "$TMP/boot/render/"
    echo 'templatefile("user_data.sh.tftpl", {domain="cego.example.test", repo_url="https://example.test/repo.git", region="eu-central-1", public_ip="203.0.113.10", data_volume="vol0abc", mail_from="noreply@cego.example.test"})' |
        terraform -chdir="$TMP/boot/render" console | sed '1d;$d' >"$TMP/boot/script"
    [ -s "$TMP/boot/script" ] && bash -n "$TMP/boot/script" || return 2
    sed -e "s#/etc/#$TMP/boot/etc/#g" -e "s#/opt/#$TMP/boot/opt/#g" -e "s#/tmp/#$TMP/boot/tmp/#g" \
        -e "s#/swapfile#$TMP/boot/swapfile#g" -e "s#/dev/disk/#$TMP/boot/dev/disk/#g" -e "s#/data#$TMP/boot/data#g" \
        "$TMP/boot/script" >"$TMP/boot/run"
    for cmd in apt-get curl python3 fallocate chmod chown mkswap swapon dpkg systemctl git docker sleep blkid mkfs.ext4 mount; do
        cat >"$TMP/boot/bin/$cmd" <<STUB
#!/bin/sh
echo "$cmd \$*" >>"$TMP/boot/calls"
[ "$cmd" != "$1" ] || exit 1
[ "$cmd" != git ] || mkdir -p "$TMP/boot/opt/cego"
[ "$cmd" != python3 ] || echo "${PUBLIC_IP_STUB:-203.0.113.10}"
[ "$cmd" != blkid ] || exit ${BLKID_STATUS:-2}
STUB
        /bin/chmod +x "$TMP/boot/bin/$cmd"
    done
    PATH="$TMP/boot/bin:$PATH" bash "$TMP/boot/run"
}

test_4_first_boot() {
    boot none || return 1
    last=0
    for step in '^python3 ' '^fallocate -l 1G' '^swapon ' \
        '^apt-get .*install.* docker.io docker-cli docker-compose docker-buildx git' \
        'curl .*amazon-ssm-agent.deb' '^dpkg -i .*amazon-ssm-agent.deb' \
        '^blkid ' '^mkfs.ext4 ' '^mount ' '^systemctl daemon-reload' '^chown 65534:65534 ' \
        '^git clone --branch main https://example.test/repo.git' '^docker compose up -d --build'; do
        line=$(grep -nE -- "$step" "$TMP/boot/calls" | head -1 | cut -d: -f1)
        [ -n "$line" ] && [ "$line" -gt "$last" ] || { echo "missing or out of order: $step"; cat "$TMP/boot/calls"; return 1; }
        last=$line
    done
    grep -qx 'DOMAIN=cego.example.test' "$TMP/boot/opt/cego/.env" || { echo ".env: DOMAIN not set"; return 1; }
    grep -q 'swapfile none swap' "$TMP/boot/etc/fstab" || { echo "swap not in fstab"; return 1; }
    env="$TMP/boot/opt/cego/.env"
    for line in "DATA_DIR=$TMP/boot/data/app" 'CEGO_BASE_URL=https://cego.example.test' \
        'CEGO_MAIL_FROM=noreply@cego.example.test' 'AWS_DEFAULT_REGION=eu-central-1'; do
        grep -qx "$line" "$env" || { echo ".env: missing $line"; cat "$env"; return 1; }
    done
    ! grep -q CEGO_MAILER "$env" || { echo ".env: registration must be closed on a new volume"; return 1; }
    grep -q ' ext4 defaults,nofail' "$TMP/boot/etc/fstab" || { echo "data volume not in fstab"; return 1; }
    grep -qx "RequiresMountsFor=$TMP/boot/data" "$TMP/boot/etc/systemd/system/docker.service.d/cego-data.conf"
}

test_data_volume_is_never_reformatted() {
    (export BLKID_STATUS=0; boot none) || return 1
    ! grep -q '^mkfs' "$TMP/boot/calls" || { echo "formatted a volume with data"; return 1; }
    # An unreadable volume stops the start instead of being formatted.
    (export BLKID_STATUS=4; boot none) && { echo "went on after a failed probe"; return 1; }
    ! grep -qE '^(mkfs|git)' "$TMP/boot/calls" || return 1
    (export NO_VOLUME=1; boot none) && { echo "went on without the volume"; return 1; }
    ! grep -qE '^(mkfs|git)' "$TMP/boot/calls"
}

test_4_stops_at_first_error() {
    boot git
    [ $? = 1 ] || { echo "script did not fail"; return 1; }
    ! grep -q '^docker compose' "$TMP/boot/calls"
}

test_4_waits_for_elastic_ip() {
    # Until the metadata shows the Elastic IP, nothing is installed and the script fails.
    PUBLIC_IP_STUB=198.51.100.99 boot none >/dev/null 2>&1 && { echo "went on with the wrong IP"; return 1; }
    ! grep -q '^apt-get' "$TMP/boot/calls"
}

# Runs deploy.sh or smoke.sh with stubbed terraform, aws and curl.
stubbed() { # script
    mkdir -p "$TMP/bin"
    cat >"$TMP/bin/terraform" <<'STUB'
#!/bin/sh
for last; do :; done
[ -z "${NO_INSTANCE:-}" ] || { echo "Error: Output \"$last\" not found" >&2; exit 1; }
case $last in
    instance_id) printf i-0123 ;;
    region) printf eu-central-1 ;;
    url) printf https://cego.example.test ;;
esac
STUB
    cat >"$TMP/bin/aws" <<'STUB'
#!/bin/sh
echo "aws $*" >>"$CALLS"
case "$*" in
    *send-command*) [ -z "${SEND_FAILS:-}" ] || { echo "AccessDenied" >&2; exit 254; }; echo cmd-1 ;;
    *"--query Status "*) echo "${REMOTE_STATUS:-Success}" ;;
    *StandardOutputContent*) echo "remote stdout" ;;
    *StandardErrorContent*) echo "remote stderr" ;;
    *describe-instance-information*) echo "${PING:-Online}" ;;
    *get-email-identity*) echo "${VERIFIED:-True}" ;;
    *get-account*) echo "${PRODUCTION:-True}" ;;
esac
STUB
    cat >"$TMP/bin/curl" <<'STUB'
#!/bin/sh
case "$*" in
    *https://cego.example.test/api/cards*) printf '%s' "${HTTPS_CODE:-200}" ;;
    *https://cego.example.test/api/me*) printf '%s' "${ME_CODE:-401}" ;;
    *http://cego.example.test*) printf '%s' "${HTTP_CODE:-000}" ;;
esac
STUB
    /bin/chmod +x "$TMP/bin/"*
    : >"$TMP/calls"
    script=$1; shift
    CALLS="$TMP/calls" POLL_SECONDS=0 PATH="$TMP/bin:$PATH" "$INFRA/$script" "$@"
}

stubbed_args() { stubbed registration.sh "$@"; }

fails_with() { # text, script
    out=$(stubbed "$2" 2>&1) && { echo "exit 0: $out"; return 1; }
    echo "$out" | grep -q -- "$1" || { echo "no '$1' in: $out"; return 1; }
}

test_5_smoke_passes() { stubbed smoke.sh; }
test_5_smoke_fails_with_message() {
    (export HTTPS_CODE=000; fails_with 'FAIL.*/api/cards' smoke.sh) &&
    (export HTTP_CODE=308; fails_with 'FAIL.*port 80' smoke.sh) &&
    (export PING=None; fails_with 'FAIL.*SSM' smoke.sh) &&
    (export ME_CODE=500; fails_with 'FAIL.*/api/me' smoke.sh) &&
    (export VERIFIED=False; fails_with 'FAIL.*SES' smoke.sh) &&
    (export NO_INSTANCE=1; fails_with 'terraform apply' smoke.sh)
}

test_6_update() {
    stubbed deploy.sh || return 1
    for step in 'git pull' 'docker compose up -d --build' 'docker image prune -f' 'i-0123' 'eu-central-1'; do
        grep -q -- "$step" "$TMP/calls" || { echo "missing: $step"; cat "$TMP/calls"; return 1; }
    done
}
test_6_update_failures() {
    (export NO_INSTANCE=1; fails_with 'no instance' deploy.sh) &&
    (export REMOTE_STATUS=Failed; fails_with 'remote stderr' deploy.sh) &&
    (export REMOTE_STATUS=TimedOut; fails_with 'remote stdout' deploy.sh) &&
    (export SEND_FAILS=1; fails_with 'AccessDenied' deploy.sh)
}

test_registration_switch() {
    stubbed_args open || return 1
    for step in 'CEGO_MAILER=ses >/data/mail.env' "LegalPages.tsx" 'docker compose up -d' 'mountpoint -q /data'; do
        grep -qF -- "$step" "$TMP/calls" || { echo "missing: $step"; cat "$TMP/calls"; return 1; }
    done
    stubbed_args close || return 1
    grep -qF 'CEGO_MAILER=off >/data/mail.env' "$TMP/calls" && ! grep -qF LegalPages "$TMP/calls" || return 1
    out=$( (export PRODUCTION=False; stubbed_args open) 2>&1) && echo "$out" | grep -q sandbox || { echo "$out"; return 1; }
    out=$(stubbed_args maybe 2>&1) && return 1
    echo "$out" | grep -q usage && ! grep -q send-command "$TMP/calls"
}

# The pattern of registration.sh against the real legal pages: drafts are caught, filled-in pages are not.
test_placeholder_guard() {
    pattern=$(sed -n "s/.*grep -qE '\([^']*\)' frontend.*/\1/p" "$INFRA/registration.sh")
    pages="$INFRA/../frontend/src/account/LegalPages.tsx"
    [ -n "$pattern" ] || { echo "no pattern"; return 1; }
    printf '<p>[Kontaktadresse]</p>' | grep -qE "$pattern" || return 1
    ! sed 's/\[[A-Z][^]]*\]/filled in/g' "$pages" | grep -E "$pattern"
}

check "fmt, init, validate" test_tf_files
check "1-4 terraform test (mocked AWS)" terraform test -no-color
check "2 no other access" test_2_no_other_access
check "3 no other record" test_3_no_other_record
check "4 first boot" test_4_first_boot
check "4 stops at first error" test_4_stops_at_first_error
check "4 waits for the Elastic IP" test_4_waits_for_elastic_ip
check "data volume is never reformatted" test_data_volume_is_never_reformatted
check "5 smoke.sh passes" test_5_smoke_passes
check "5 smoke.sh fails with a message" test_5_smoke_fails_with_message
check "6 deploy.sh updates" test_6_update
check "6 deploy.sh failures" test_6_update_failures
check "registration.sh open and close" test_registration_switch
check "registration.sh placeholder guard" test_placeholder_guard
exit $failed
