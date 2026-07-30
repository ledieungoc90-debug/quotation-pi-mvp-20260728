# System Architecture for Agent Handoff

## Purpose

The application connects sales PI creation with company-specific product
catalogs and Feishu supply-chain collaboration.

## Main components

| Area | Main paths | Responsibility |
|---|---|---|
| Document editor | `src/components/document/`, `src/app/documents/` | Customer, product, commercial terms, draft save, preview, formal confirmation |
| Document domain | `src/modules/documents/` | Snapshots, numbering, totals, validation, preview, submission |
| Export | `src/modules/documents/export/` | PDF, Excel, PNG preview, immutable versions |
| Products | `src/modules/products/` | Local and connected product catalogs, source isolation |
| Companies/settings | `src/modules/settings/` | Company, payment, bank, and product-source defaults |
| Feishu orders | `src/modules/orders/`, `src/lib/feishu.ts` | Order header, order lines, procurement sync |
| Persistence | `src/db/`, `data/app.db` | SQLite schema and local application data |
| Private files | `src/lib/storage.ts`, `data/files/` | Product images and exported files |

## PI lifecycle

```text
Editor
  -> saveDraftAction
  -> documents row status DRAFT
  -> /documents/:id/preview
  -> draft PDF + PNG rendered on demand (no formal version)
  -> POST /documents/:id/submit
  -> promote internal DRAFT UUID to formal PI number
  -> validate snapshot
  -> generate Excel + PDF + PNG
  -> write PENDING version files
  -> mark version READY and document EXPORTED
  -> synchronize confirmed snapshot to Feishu
```

New PI drafts use an internal `DRAFT-<uuid>` database number. The preview PDF
displays `DRAFT`. Formal number promotion occurs only during confirmed
submission. Existing formal PI revisions retain their number.

## Export consistency

`DocumentSnapshot` is the common input for totals, PDF, Excel, PNG preview, and
Feishu mapping. Formal files are stored under unique version keys. A version is
visible only when its database status is READY. Preview storage uses a renderer
revision suffix to invalidate historically blank PNG files.

## Product sources

Product sources belong to a tenant and can be selected manually or suggested
from a company default. Connected Feishu catalog records carry source metadata
into PI lines. Reviewers should verify that source/tenant ownership is checked
at service boundaries rather than trusted only from client payloads.

## Feishu flow

Configured environment variables identify:

- Product catalog table
- Order table
- Order line table
- Procurement follow-up table

Confirmed standalone PI exports can create an order and associated product-line
records. PI documents linked to procurement records update the existing
procurement record. A key audit area is whether IDs returned from standalone
order creation are persisted and reused for later PI revisions.

## Concurrency model

- SQLite transactions protect number allocation and version reservation.
- Formal versions use PENDING -> READY publication.
- Document status updates use snapshot/time comparisons to avoid marking a newer
  draft exported by an older concurrent export.
- Submission currently coalesces simultaneous requests in one Node process.
  Cross-process/database-level idempotency requires independent review.

## Production topology

```text
Restricted public proxy/network
  -> host loopback 127.0.0.1:3010
  -> Docker container quotation-pi-app:3000
  -> /app/data/app.db
  -> /app/data/files
  -> Feishu OpenAPI
```

There is no application login. The network/proxy boundary is therefore a
critical security control.

## Authoritative supporting documents

- Product requirements and earlier designs: `docs/superpowers/specs/`
- Implementation plans: `docs/superpowers/plans/`
- Production evidence: `docs/acceptance/quotation-pi-mvp.md`
- Deployment safeguards: `docs/runbooks/internal-deployment.md`
- Active review contract: `.ai/tasks/TASK-CLAUDE-AUDIT.md`

