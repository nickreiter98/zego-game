#!/bin/sh
# Updates the running server through SSM: pull main, rebuild, prune old images.
set -eu
cd "$(dirname "$0")"

id=$(terraform output -raw instance_id) && region=$(terraform output -raw region) || id=
case $id in
    i-*) ;;
    *) echo "deploy: no instance, run terraform apply first" >&2; exit 1 ;;
esac

commands='set -e; export HOME=/root; cd /opt/cego; git pull --ff-only origin main; docker compose up -d --build; docker image prune -f; docker builder prune -f --filter until=168h'
command_id=$(aws ssm send-command --region "$region" --instance-ids "$id" \
    --document-name AWS-RunShellScript --parameters "commands=[\"$commands\"]" \
    --query Command.CommandId --output text)

invocation() { # field
    aws ssm get-command-invocation --region "$region" --command-id "$command_id" \
        --instance-id "$id" --query "$1" --output text
}

echo "deploy: command $command_id on $id"
status=Pending
# At most 20 minutes. The invocation can be missing for a moment after sending.
for _ in $(seq 240); do
    sleep "${POLL_SECONDS:-5}"
    status=$(invocation Status 2>/dev/null) || status=Pending
    case $status in
        Pending | InProgress | Delayed) ;;
        *) break ;;
    esac
done

invocation StandardOutputContent || true
invocation StandardErrorContent >&2 || true
[ "$status" = Success ] || { echo "deploy: failed, status $status" >&2; exit 1; }
echo "deploy: done"
