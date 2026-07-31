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
- Canonical baseline: `main` at `1bd7dc0`
- Production application source commit: `8769891`
- Remote handoff branch: `handoff/current-production`
- Worktree: clone this branch into a normal local project directory on the
  receiving Mac
- Previous pull request:
  `https://github.com/ledieungoc90-debug/quotation-pi-mvp-20260728/pull/1`
  (merged)
- Current unique writer after user approval: Claude Code
- Previous writer: Codex, stopped after preparing this handoff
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

- Current production: Alibaba Cloud Beijing, `http://39.106.180.229/`
- Previous Alibaba Cloud Hong Kong deployment remains the rollback target
- Production application and reverse proxy containers were healthy after the
  2026-07-31 migration
- Active product count: 88
- Historical documents: 30
- READY export versions: 26
- Active company profiles: 2
- Product sources: 2
- Customers: 38
- Private files: 148
- Draft preview PNG verified as 893x1263 with non-white pixels
- Deployment and backup evidence:
  `docs/acceptance/quotation-pi-mvp.md` and
  `docs/acceptance/2026-07-31-beijing-server-migration.md`

### Validation evidence

- Full Vitest suite: 60 files, 187 tests passed at the UI deployment handoff
- TypeScript typecheck passed
- ESLint passed
- Next.js production build passed
- Key Playwright regression: 24 passed, 1 skipped because no matching exported
  fixture existed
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

- Completed: Codex implementation, merged canonical `main`, production
  deployment, Beijing server migration, validation, and handoff preparation
- Completed 2026-07-31: Claude Code read-only audit on this baseline; core
  business modules verified byte-identical to the previously audited
  `1138aa8`, so the 2026-07-30 findings carry over. Backlog approved by the
  user with standing authority granted for development work.
- Completed on branch `fix/audit-p0-fixes` (verify.sh full green,
  196/196 tests, lint/typecheck/build passed):
  - `fe9049d` cross-platform e2e-sandbox test (was Windows-only cmd.exe)
  - `ddbfb37` P0-1: persist Feishu order/line record IDs
    (documents.feishu_order_record_id / feishu_order_line_ids); revisions
    update the existing order and delete/recreate lines instead of
    duplicating
  - `85c50ed` P0-2: persist sync outcome
    (documents.feishu_sync_state / feishu_sync_error); resubmitting an
    unchanged formal PI retries a FAILED sync; no more hardcoded
    `feishuSynced: true`; legacy NULL-state documents keep old behavior
  - `f78a361` P1: validate snapshot before promoting the formal number
  - `ffb05f4` P0-3: quotation exports no longer run Feishu sync (no more
    spurious orders)
- Known limitations: pre-fix standalone PIs have no persisted record IDs
  (next revision still creates one new Feishu order, then tracked);
  real-Feishu behavior (incl. deleteRecord permission) not yet exercised
- Completed 2026-07-31 (later, same branch, each verified green):
  - `20968c2` T3: saveDraft optimistic locking (baseUpdatedAt, conflict is
    rejected with an actionable message instead of silent overwrite)
  - `7102305` T4: server-side zod payload validation; client-supplied
    numbers rejected on new standalone documents (work-order PIs exempt);
    line/product source ownership enforced against the tenant
  - `9076cf4` T5: 60s in-memory Feishu catalog cache (per tenant+source,
    failures not cached)
- Remaining backlog: T6 read-only Feishu order-table audit for
  spurious/duplicate records (needs Feishu credentials; run on the
  production host or with user-provided env), cross-process idempotency
  (deferred while single-container), application login/roles before
  multi-company rollout
- Pull request: #2 (fix/audit-p0-fixes -> main), verify.sh full green at
  every commit; merge pending (merge command blocked by local tool
  permissions; user merges or grants `gh pr merge`)
- Next single action: merge PR #2, then decide deployment window

## Post-deployment update — 2026-07-30

- Pull request 1 is merged and `main` is the active source branch.
- Production application release: `8769891982702adf897629ee67498b365dd2a4eb`.
- The Airtable-inspired workspace UI and PI preview action were verified in the
  authenticated production Chrome session.

## Infrastructure update — 2026-07-31

- Production moved from Alibaba Cloud Hong Kong to Alibaba Cloud Beijing.
- The Beijing host uses the same verified application data and container
  images; database counts and private file checksums matched after migration.
- The Hong Kong host remains online only as the rollback target.
- Claude Code must not deploy, stop either host, modify proxy settings, or
  write Feishu data without explicit user approval for that exact action.

