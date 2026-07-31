# Hong Kong quotation/PI application shutdown

Date: 2026-07-31

## Scope

The previous Alibaba Cloud Hong Kong quotation/PI application was taken
offline after the Beijing deployment was accepted. The server itself was not
released or deleted because it also hosts unrelated services.

## Action

- Target SSH alias: `quotation-pi-aliyun`
- Target Compose project: `/opt/quotation-pi/deploy/docker-compose.yml`
- Stopped service: `app`
- Stopped container: `quotation-pi-app`
- Preserved application files and data: `/opt/quotation-pi`

## Verification

- `quotation-pi-app` status: stopped
- `127.0.0.1:3010`: no listener
- Shared Caddy: still running
- Unrelated Directus and PostgreSQL containers: still running and unaffected

The Hong Kong quotation/PI application is no longer a live rollback
environment. Restarting it requires explicit user approval.
