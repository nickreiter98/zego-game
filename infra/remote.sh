# Sourced by deploy.sh and registration.sh, which set `me` for the messages.

# Sets `id` and `region` from the Terraform state.
server() {
    id=$(terraform output -raw instance_id) && region=$(terraform output -raw region) || id=
    case $id in
        i-*) ;;
        *) echo "$me: no instance, run terraform apply first" >&2; exit 1 ;;
    esac
}

invocation() { # field
    aws ssm get-command-invocation --region "$region" --command-id "$command_id" \
        --instance-id "$id" --query "$1" --output text
}

# Runs the commands (without double quotes) on the server through SSM and shows their output.
remote() {
    command_id=$(aws ssm send-command --region "$region" --instance-ids "$id" \
        --document-name AWS-RunShellScript --parameters "commands=[\"$1\"]" \
        --query Command.CommandId --output text)

    echo "$me: command $command_id on $id"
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
    [ "$status" = Success ] || { echo "$me: failed, status $status" >&2; exit 1; }
    echo "$me: done"
}
