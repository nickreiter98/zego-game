# AWS EC2 for Cego: spec

Revision 2: HTTPS only. Port 80 is closed, so there is no HTTP redirect.

## Requirements

**Problem.** Cego has a Docker setup but no server. It should run at https://cego.nick-reiter-consulting.de on one small EC2 instance, created with Terraform.

**Non-goals.** CI/CD, load balancer, image registry, backups, monitoring, login, remote Terraform state, changes to the app, `Dockerfile` or `compose.yaml`.

### Acceptance examples

1. **Server.** Given the default variables, when planned, then there is one `t4g.micro` with an ARM64 Debian 13 image, an encrypted 8 GB gp3 root disk and IMDSv2 required.
2. **Network.** Given the plan, then inbound is allowed on TCP 443 only (no 80, no 22), and the instance role has only `AmazonSSMManagedInstanceCore`.
3. **DNS.** Given `cego` already points to 94.139.28.217, when applied, then the `cego` A record (TTL 300) points to the Elastic IP. No other record is managed.
4. **First boot.** Given a new instance, then the start script adds 1 GB swap, installs the SSM agent and Docker, clones `main` of the public repo, sets `DOMAIN` and runs `docker compose up -d --build`. It stops at the first error.
5. **Live.** Given the apply and first boot are done (several minutes), then `https://cego.nick-reiter-consulting.de/api/cards` answers 200 with a valid certificate, port 80 does not answer and the instance is online in SSM. `infra/smoke.sh` checks this and fails with a message otherwise.
6. **Update.** Given a running server, when `infra/deploy.sh` runs, then it pulls `main`, rebuilds and prunes old images. If there is no instance or the remote command fails, it prints the output and exits non-zero.

### Decisions

| Topic | Decision |
|---|---|
| Region, network | eu-central-1, default VPC |
| Size | `t4g.micro`, variable `instance_type` |
| HTTPS | Caddy stays; port 80 is closed in the security group, `compose.yaml` is unchanged. Caddy gets the certificate over port 443 (TLS-ALPN-01) |
| Admin | SSM Session Manager, no SSH key |
| State | local file, ignored by git |
| Image updates | a newer Debian image does not replace the server; a changed start script does |

**Cost per month** (approximate, without VAT): instance 7.00 + public IPv4 3.65 + disk 0.80 = **about 11.50 USD**.

### Run and test

```
./infra/test.sh                     # offline: fmt, validate, terraform test (mocked AWS), script checks
terraform -chdir=infra init && terraform -chdir=infra apply
./infra/smoke.sh                    # example 5, against the live server
./infra/deploy.sh                   # example 6
terraform -chdir=infra destroy
```

## Architecture

```mermaid
flowchart LR
    B[Browser] -->|443| E[Elastic IP - new]
    R[Route 53 cego A record - changed] -.-> E
    E --> C
    subgraph EC2 [EC2 t4g.micro - new]
        C[Caddy] --> A[cego app]
    end
    D[Developer: Terraform, deploy.sh - new] -->|AWS API, SSM| EC2
    G[GitHub main] -->|clone, pull| EC2
```

```mermaid
sequenceDiagram
    participant D as Developer
    participant AWS
    participant S as Server
    participant LE as Let's Encrypt
    D->>AWS: terraform apply
    AWS->>S: start with user data
    AWS->>AWS: point cego to the Elastic IP
    S->>S: swap, SSM agent, Docker
    S->>S: clone main, compose up --build
    S->>LE: request certificate (Caddy)
    D->>S: smoke.sh over HTTPS
```

### Files

| File | Change |
|---|---|
| `infra/main.tf` | new: provider, AMI and zone lookup, security group, IAM role, instance, Elastic IP, DNS record (`allow_overwrite`) |
| `infra/variables.tf`, `infra/outputs.tf` | new: region, instance type, domain, repo URL; instance id, IP, URL |
| `infra/user_data.sh.tftpl` | new: start script |
| `infra/deploy.sh`, `infra/smoke.sh` | new: update through SSM; live check |
| `infra/test.sh`, `infra/tests/infra.tftest.hcl` | new: offline tests |
| `infra/.terraform.lock.hcl` | new: provider versions |
| `.gitignore` | ignore `infra/.terraform/` and state files |
| `README.md` | deployment on AWS, test command |

Read only: `Dockerfile`, `compose.yaml`, `Caddyfile`, `.env.example`.

**New dependencies:** Terraform AWS provider; on the server `docker.io`, `docker-cli`, `docker-compose`, `docker-buildx`, `git`, Amazon SSM agent (the Debian image does not include it).

**Rejected:** `t4g.nano` (your choice), IPv6 only, ECR, ECS/App Runner/load balancer.

## Risks and open questions

| Risk | Recommendation |
|---|---|
| `destroy` deletes the `cego` record; the old value 94.139.28.217 is not restored | accept, noted in the README |
| Whatever 94.139.28.217 serves under `cego` is no longer reachable by that name | accepted in the proposal |
| The server builds whatever is on `main` | accept; deploys are manual |
| 8 GB disk can fill up over many rebuilds | prune in `deploy.sh`; enlarge the disk if needed |
| The IAM user `exxeta` may lack rights for IAM or EC2 | apply shows it; I report what is missing |
| Replacing the server ends games and requests a new certificate | accept |

| Without port 80, an explicit `http://` link does not load | accept, as requested |

No open questions.
