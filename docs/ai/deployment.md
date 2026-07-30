# Production Deployment Handoff

## Safety boundary

Deployment is a high-risk, serialized task. Claude Code must not deploy during
the initial audit. Obtain explicit user approval for the exact commit and
environment before any production action.

Do not print, copy, or commit secret values. The repository documents only
variable names and controlled paths.

## Environment

- SSH alias: `quotation-pi-aliyun`
- Application root: `/opt/quotation-pi`
- Compose file: `/opt/quotation-pi/deploy/docker-compose.yml`
- Persistent data: `/opt/quotation-pi/deploy/data`
- Backups: `/opt/quotation-pi/backups`
- Application container: `quotation-pi-app`
- Host binding: `127.0.0.1:3010 -> container:3000`
- Runtime requirement: Node 22 or newer

Secrets live outside Git in the production deployment environment. Required
variable names are defined in `deploy/docker-compose.yml`.

## Mandatory pre-deployment checks

1. Confirm the exact commit and a clean Git worktree.
2. Run `scripts/agent/verify.ps1`.
3. Review the complete diff since the currently deployed commit.
4. Confirm no database migration or Feishu schema change is hidden in the diff.
5. Check current container health.
6. Create a timestamped archive of `deploy/data`.
7. Verify the backup is non-empty before replacing the application.

## Release packaging

Deploy an archive of an exact commit, not an arbitrary dirty directory.

```powershell
git archive --format=tar.gz -o release.tar.gz <verified-commit>
Get-FileHash -Algorithm SHA256 release.tar.gz
```

Upload the archive, verify the same SHA-256 on the server, and extract it into
`/opt/quotation-pi`. Preserve the production environment and persistent data.

Only rebuild the application service unless a task explicitly authorizes more:

```text
docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app
```

## Mandatory post-deployment checks

1. `quotation-pi-app` reaches `healthy`.
2. `/health` succeeds through the intended internal path.
3. Product, document, and READY version counts do not decrease unexpectedly.
4. Exercise the exact changed user flow in a browser.
5. For preview changes, inspect actual PNG dimensions and non-white pixels.
6. Check container logs for rendering, database, or Feishu errors.
7. Record commit, backup, archive hash, health, counts, and behavioral evidence
   under `docs/acceptance/`.

## Rollback principle

If health or business verification fails:

1. Stop further writes and external sync attempts.
2. Preserve logs and the failed release identifier.
3. Restore the previous verified source/image.
4. Restore persistent data only when data corruption or an authorized migration
   requires it; do not overwrite newer valid business data reflexively.
5. Re-run health and business checks.

See `docs/runbooks/internal-deployment.md` for the base backup/restore rules and
`docs/acceptance/quotation-pi-mvp.md` for recent real deployment examples.

