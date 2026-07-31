# Quotation & PI Workspace Rules

## Project purpose

This is an internal sales and supply-chain workspace for creating quotations and
Proforma Invoices, selecting products from company-specific catalogs, exporting
versioned PDF/Excel files, and synchronizing confirmed PI data to Feishu Base.

## Source of truth

- Git commits, the active task card in `.ai/tasks/`, tests, and deployment
  acceptance records are authoritative.
- `DESIGN.md` is the visual source of truth for application UI changes.
- Chat history and agent memory are temporary context, not project state.
- Read the active task card and relevant files under `docs/ai/` before changing
  code.
- Read `DESIGN.md` before changing layout, styling, or interaction behavior.
- One task has one branch, one worktree, and one active writer.

## Current stack

- Next.js 16 App Router, React 19, TypeScript
- SQLite via `better-sqlite3`
- Vitest and Testing Library; Playwright for browser acceptance
- React PDF, PDF.js, `@napi-rs/canvas`, Sharp, ExcelJS
- Docker with Node 22 for production
- Feishu Base OpenAPI for product catalogs, orders, order lines, and procurement

## Required commands

Use `npm.cmd` on Windows and `npm` on macOS/Linux.

```powershell
npm.cmd install
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test -- --maxWorkers=1
npm.cmd run build
```

The canonical repository verification entrypoints are:

```powershell
# Windows
powershell -ExecutionPolicy Bypass -File scripts/agent/verify.ps1
```

```bash
# macOS / Linux
bash scripts/agent/verify.sh
```

Run focused tests while implementing. Run the full verification script before
claiming completion or requesting review.

## Development rules

- Inspect existing behavior and tests before editing.
- For bugs, reproduce the failure and add a regression test before the fix.
- Preserve user changes and unrelated dirty files.
- Prefer small, intention-revealing commits.
- Do not combine feature work, broad refactoring, dependency upgrades, and
  formatting in one change.
- Do not silently expand the task scope. Update the task card and request
  approval first.
- Keep immutable export versions immutable. A revision creates a new version.
- Never expose application secrets, access tokens, customer-sensitive data, or
  production `.env` values in prompts, logs, commits, or task cards.

## Business invariants

- Draft PI preview does not consume a formal PI number.
- Saving or previewing a draft does not synchronize it to Feishu.
- Formal confirmation assigns or preserves the PI number, writes READY export
  files, and only then synchronizes to Feishu.
- Repeated confirmation must not create duplicate formal versions.
- Editing an existing formal PI preserves its formal number and creates a new
  export version after confirmation.
- Product selection is tenant/company aware. Never mix catalog records across
  product sources or companies.
- PDF, Excel, PNG preview, order header, and order line data must be derived from
  the same saved document snapshot.
- Money is stored in integer minor units. Do not introduce floating-point money
  storage.

## High-risk areas

The following require an explicit task boundary and human approval before any
write or external side effect:

- Production deployment, rollback, backups, and server configuration
- Feishu table schema, workflows, permissions, or production records
- SQLite schema migrations or production data repair
- Authentication, secrets, network exposure, or reverse-proxy changes
- GitHub merge, branch protection, or destructive Git operations

Production has no application login and must remain behind the existing
restricted proxy/network boundary. Never expose port 3000/3010 publicly.

## Deployment safety

- Current production is the Alibaba Cloud Beijing host referenced through the
  local SSH alias `quotation-pi-beijing`; credentials are not stored in this
  repository.
- The previous Alibaba Cloud Hong Kong host is referenced through
  `quotation-pi-aliyun`. Its quotation/PI application is intentionally stopped
  and it is not a live rollback target. Do not start it without explicit user
  approval.
- Application path: `/opt/quotation-pi`
- Persistent data: `/opt/quotation-pi/deploy/data`
- Compose file: `/opt/quotation-pi/deploy/docker-compose.yml`
- Rebuild only the `app` service unless a task explicitly authorizes more.
- Before deployment, create and verify a non-empty data backup.
- Upload an archive of an exact verified commit and verify SHA-256 remotely.
- After deployment, verify container health, relevant UI/API behavior, and
  production data counts. Record evidence in `docs/acceptance/`.

## Review expectations

An independent reviewer should prioritize:

- Requirement mismatches and user-visible regressions
- Numbering, concurrency, idempotency, and duplicate Feishu records
- Tenant/product-source isolation
- Data loss, permissions, secrets, and deployment rollback
- Error recovery and missing behavioral tests

Do not report style preferences as defects. Findings should include severity,
file/line evidence, impact, and a reproducible verification method.
