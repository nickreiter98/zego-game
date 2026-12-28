# Feedback

## Proposal (2026-12-29)

- Approved: repoint only the `cego` record to the new server.
- Changed: `t4g.micro` instead of the recommended `t4g.nano`, so the build on the server has 1 GB RAM.
- Approved: Debian, Elastic IP, ports 80/443, SSM instead of SSH, build on the server, `deploy.sh`, local state.

## Spec revision 1

- Asked whether Caddy is needed. Answer: kept for the certificate.
- Changed: "only keep https", so port 80 is closed.
