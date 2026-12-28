# Status

- Phase: live and checked (smoke.sh, deploy.sh), waiting for OK to open the pull request
- Server: i-01273d4b54f4a5dcb, 63.186.14.32. State: infra/terraform.tfstate in this worktree, not committed
- Merged: origin/main 1436e5d
- Risk: SSM agent .deb is installed over HTTPS without signature check
- Type: backend/infrastructure
- Base: 1436e5d (origin/main), branch feat/aws-ec2
- Test: ./infra/test.sh (to be built)
