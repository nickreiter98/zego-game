# AWS EC2 for Cego: proposal

Goal: the existing Docker setup runs on the smallest EC2 server at https://cego.nick-reiter-consulting.de.

## Behaviour (Terraform in `infra/`, region eu-central-1)

- One `t4g.nano` (ARM, 2 vCPU, 0.5 GB RAM), Debian 13, 8 GB gp3 disk, 2 GB swap, default VPC.
- Elastic IP; Route 53 A record `cego` points to it (zone already in the account).
- Open ports: 80 and 443 only. Admin access through SSM Session Manager, no SSH key.
- First boot installs Docker, clones the public repo (`main`), sets `DOMAIN`, runs `docker compose up -d --build`. Caddy gets the certificate.
- Update: `infra/deploy.sh` runs `git pull && docker compose up -d --build` through SSM.
- Terraform state stays local and is not committed.

```
terraform -chdir=infra apply     # create
infra/deploy.sh                  # update the app
terraform -chdir=infra destroy   # remove everything, including the DNS record
```

## Cost per month (approximate, without VAT)

| Item | USD |
|---|---|
| t4g.nano | 3.50 |
| public IPv4 address | 3.65 |
| 8 GB disk | 0.80 |
| **Total** | **about 8** |

## Open points (with recommendation)

1. `cego` currently points to 94.139.28.217 (as do `home`, `www` and the apex). Only `cego` would be changed.
2. Size: `t4g.nano`. The image is built on the server, slowly because of swap. If the build fails, `t4g.micro` (1 GB, +3.50 USD) is one variable.
3. No login, and games live in memory: a restart ends running games (as today).

## Rejected

- IPv6 only (saves 3.65 USD): many visitors could not reach the game.
- Image registry (ECR): more parts, only needed if building on the server fails.
- ECS, App Runner, load balancer: more expensive than one server.
