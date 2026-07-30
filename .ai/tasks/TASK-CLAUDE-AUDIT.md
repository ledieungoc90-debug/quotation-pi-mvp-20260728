# TASK-CLAUDE-AUDIT: Independent project audit and optimization backlog

## Goal

Independently review the current quotation/PI and Feishu collaboration system,
then produce a prioritized, evidence-backed optimization backlog. Do not change
production code during the audit.

## Non-goals

- No code changes during the initial audit
- No Feishu schema, workflow, permission, or record changes
- No production deployment, data migration, or server configuration changes
- No PR merge or branch cleanup
- No broad rewrite based only on style preference

## Baseline and ownership

- Repository: `ledieungoc90-debug/quotation-pi-mvp-20260728`
- Baseline before handoff artifacts: `23c7e28`
- Starting commit: current `HEAD` after fetching the handoff commit
- Branch: `feature/multi-tenant-product-sources`
- Worktree:
  `C:\Users\yaoyi\Documents\公司AI部署\开发工作区\quotation-pi-mvp\.worktrees\multi-tenant-product-sources`
- Pull request: `https://github.com/ledieungoc90-debug/quotation-pi-mvp-20260728/pull/1`
- Current unique writer after handoff: Claude Code
- Previous writer: Codex, stopped after committing and pushing this handoff
- Initial role: independent read-only reviewer

## Allowed scope

- Read all repository code, tests, Git history, PR diff, and documentation
- Run local read-only tests, lint, typecheck, builds, and static analysis
- Inspect existing production acceptance evidence
- Propose new task cards and worktree boundaries

## Prohibited scope

- Editing files before the user approves the audit backlog
- Reading or printing secret values
- Writing production or Feishu data
- Running deployment or destructive Git commands

## Current system state

### Completed

- Multi-company product source registry and product selection
- Feishu product catalog/order/order-line/procurement integration
- PI product short name, color, product image, and responsive layout
- Order-to-procurement auto-routing workflow
- Versioned PDF and Excel exports
- PDF-identical first-page PNG preview and immutable formal export versions
- Draft PI flow: edit -> preview -> confirm formal PI -> Feishu sync
- Draft preview does not consume a formal number or sync Feishu
- Linux preview rendering fixed by using Node 22 in production

### Production evidence

- Production application container was healthy after the latest deployment
- Active product count: 88
- Historical documents: 22
- READY export versions: 24
- Draft preview PNG verified as 893x1263 with non-white pixels
- Deployment and backup evidence:
  `docs/acceptance/quotation-pi-mvp.md`

### Validation evidence

- Full Vitest suite: 56 files, 180 tests passed at the workflow handoff
- TypeScript typecheck passed
- ESLint passed
- Next.js production build passed
- Targeted Node 22/PDF preview tests passed after the Linux fix

## Priority audit questions

1. Can standalone PI revisions create duplicate Feishu order or line records
   because returned Feishu record IDs are not persisted in the document?
2. Is formal submission idempotent across multiple application processes, not
   only concurrent requests inside one Node process?
3. Can PI number promotion leave a formal number allocated when export fails?
4. Are product source and tenant boundaries enforced at every API/service layer?
5. Can stale editor snapshots or concurrent edits overwrite newer document data?
6. Are PDF, Excel, preview, Feishu header, and Feishu line records always based
   on the exact same snapshot?
7. Are error states actionable for users, especially partial Feishu sync failure?
8. Is the no-auth production boundary sufficiently protected and documented?
9. Which performance bottlenecks remain in preview generation and catalog calls?
10. Which UI workflows still require browser or mobile acceptance coverage?

## Required audit output

Produce:

1. A concise system model
2. Findings ordered by P0, P1, and P2
3. Evidence for every finding: file/line, behavior, and reproduction method
4. Explicit validation blind spots
5. A proposed set of small implementation tasks with non-overlapping boundaries
6. The single recommended first implementation task

Do not treat speculative risks as confirmed bugs. Label inferences and state
what evidence is still required.

## Completion conditions

- [ ] Repository state and task card agree
- [ ] Full PR diff and recent commits reviewed
- [ ] Relevant tests and verification scripts inspected or run
- [ ] Audit findings contain reproducible evidence
- [ ] Optimization work is split into bounded tasks
- [ ] No files or external systems were modified during the initial audit

## Current status

- Completed: Codex implementation, production deployment, validation, and
  handoff preparation
- Remaining: Claude Code independent audit and user prioritization
- Known risk: Feishu record persistence/idempotency needs independent review
- Next single action: run `scripts/agent/handoff-check.ps1`, then perform the
  read-only audit and present the backlog

## Post-deployment update — 2026-07-30

- Pull request 1 is merged and `main` is the active source branch.
- The feature worktree was removed after the verified local merge.
- Production application release: `8769891982702adf897629ee67498b365dd2a4eb`.
- Production verification: 88 active products, 26 documents, 25 READY export
  versions, 2 company profiles, healthy Node 22 container, and clean error-log
  scan.
- The Airtable-inspired workspace UI and PI preview action were verified in the
  authenticated production Chrome session.
- Claude Code should pull the latest `main`, run
  `scripts/agent/handoff-check.ps1`, and begin with the read-only audit.

