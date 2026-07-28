# Shared Foundation, Customer, and PI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a deployable internal web application where five staff members can sign in, manage customers and products, create a PI with deterministic totals, and export a versioned Excel file from the company's template.

**Architecture:** Use one Next.js TypeScript application with server-side domain services, PostgreSQL persistence, and S3-compatible file storage. Business modules depend on internal repositories and services; CRM, AI, and storage vendors sit behind adapters so later plans can add integrations without changing customer or PI rules.

**Tech Stack:** Next.js App Router, TypeScript, PostgreSQL, Drizzle ORM, Zod, Auth.js credentials authentication, Argon2id password hashing, ExcelJS, AWS SDK S3 client, Vitest, Testing Library, Playwright, Docker Compose.

## Global Constraints

- First release serves one internal company, five sales users, and administrators; do not implement multi-tenancy, billing, credits, CRM synchronization, or performance scoring.
- Roles are exactly `ADMIN` and `SALES`.
- AI never calculates PI totals and never supplies missing prices, payment details, or trade terms.
- Bank accounts, company settings, and PI templates are writable only by administrators.
- Formal PI exports are immutable versions; later edits create a new version.
- API credentials and storage credentials remain server-side.
- Store monetary values as integer minor units plus ISO currency; never use JavaScript floating-point arithmetic for persisted money.
- Every task must pass `npm run lint`, `npm run typecheck`, and its focused tests before commit.
- Git is not currently installed in the execution environment. Install Git or make commits from an environment that has Git before using the commit steps below.

---

## Planned File Map

```text
src/
├── app/                         # routes, layouts, server actions
├── modules/
│   ├── auth/                    # session and role checks
│   ├── audit/                   # immutable business action records
│   ├── customers/               # customer/contact domain and UI
│   ├── products/                # product/specification domain and UI
│   ├── settings/                # company, bank account, template config
│   ├── pi/                      # PI calculation, lifecycle, export and UI
│   └── integrations/            # future CRM connection contracts only
├── db/                          # Drizzle schema, client, migrations
└── lib/                         # env, money, storage and shared errors
tests/
├── unit/                        # pure domain tests
├── integration/                 # PostgreSQL/storage/service tests
└── e2e/                         # browser acceptance tests
```

Each module exports its public types and service functions through `index.ts`. Route files may import module public interfaces, never a neighboring module's private repository implementation.

---

### Task 1: Runnable application and test harness

**Files:**
- Create: `package.json`
- Create: `compose.yaml`
- Create: `.env.example`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `src/lib/env.ts`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `tests/unit/env.test.ts`
- Create: `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `env` with `DATABASE_URL`, `AUTH_SECRET`, `APP_URL`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY`.
- Produces: scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:integration`, and `test:e2e`.

- [ ] **Step 1: Scaffold the TypeScript application**

Run:

```powershell
npx create-next-app@latest . --ts --eslint --app --src-dir --use-npm --import-alias "@/*" --no-tailwind
npm install zod
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @playwright/test
```

Expected: `npm run dev` starts a Next.js application and `package-lock.json` pins resolved dependency versions.

- [ ] **Step 2: Write the failing environment test**

```ts
// tests/unit/env.test.ts
import { describe, expect, it } from "vitest";

describe("environment", () => {
  it("rejects a missing database URL", async () => {
    const previous = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    await expect(import("@/lib/env")).rejects.toThrow("DATABASE_URL");
    process.env.DATABASE_URL = previous;
  });
});
```

- [ ] **Step 3: Run the test and verify failure**

Run: `npm test -- tests/unit/env.test.ts`

Expected: FAIL because `@/lib/env` does not exist.

- [ ] **Step 4: Implement validated server environment**

```ts
// src/lib/env.ts
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  APP_URL: z.string().url(),
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
});

export const env = schema.parse(process.env);
```

Create `.env.example` with the same eight keys and non-secret local examples. Configure `compose.yaml` with PostgreSQL and MinIO health checks and named volumes. Add a smoke page with links for Customers, Products, and PI.

- [ ] **Step 5: Verify the application**

Run:

```powershell
docker compose up -d
npm run lint
npm run typecheck
npm test -- tests/unit/env.test.ts
npm run build
```

Expected: all commands exit 0; PostgreSQL and MinIO report healthy.

- [ ] **Step 6: Commit**

```powershell
git add package.json package-lock.json compose.yaml .env.example src vitest.config.ts playwright.config.ts tests
git commit -m "chore: scaffold internal sales workbench"
```

---

### Task 2: Database schema and repository transaction boundary

**Files:**
- Create: `drizzle.config.ts`
- Create: `src/db/client.ts`
- Create: `src/db/schema.ts`
- Create: `src/db/migrate.ts`
- Create: `src/db/transaction.ts`
- Create: `tests/integration/db-schema.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: `db` Drizzle client.
- Produces: `withTransaction<T>(work: (tx: DbTransaction) => Promise<T>): Promise<T>`.
- Produces tables for users, customers, contacts, products, company settings, bank accounts, PI templates, PIs, PI lines, PI versions, files, audit events, external connections, and external ID mappings.

- [ ] **Step 1: Install persistence dependencies**

Run:

```powershell
npm install drizzle-orm postgres
npm install -D drizzle-kit
```

- [ ] **Step 2: Write the failing schema test**

```ts
// tests/integration/db-schema.test.ts
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { db } from "@/db/client";

it("creates the PI and audit tables", async () => {
  const rows = await db.execute<{ tablename: string }>(sql`
    select tablename from pg_tables
    where schemaname = 'public'
      and tablename in ('pis', 'pi_versions', 'audit_events')
  `);
  expect(rows.map((row) => row.tablename).sort()).toEqual([
    "audit_events", "pi_versions", "pis",
  ]);
});
```

- [ ] **Step 3: Run the integration test and verify failure**

Run: `npm run test:integration -- tests/integration/db-schema.test.ts`

Expected: FAIL because the database client and tables do not exist.

- [ ] **Step 4: Define schema invariants**

Implement `src/db/schema.ts` with UUID primary keys, `createdAt`, and `updatedAt`. Use these exact enum values:

```ts
export const roleValues = ["ADMIN", "SALES"] as const;
export const piStatusValues = ["DRAFT", "FORMAL"] as const;
export const fileKindValues = ["PI_TEMPLATE", "PI_EXPORT", "ATTACHMENT"] as const;
export const connectionKindValues = ["CRM", "WHATSAPP"] as const;
```

Enforce database constraints: unique user email; unique PI number; unique `(piId, versionNumber)`; positive line quantity; non-negative integer minor-unit amounts; one external mapping per `(connectionId, entityType, externalId)`; append-only audit event identifiers.

- [ ] **Step 5: Generate and apply the migration**

Run:

```powershell
npx drizzle-kit generate
npm run db:migrate
npm run test:integration -- tests/integration/db-schema.test.ts
```

Expected: migration succeeds and focused test passes.

- [ ] **Step 6: Verify and commit**

Run: `npm run lint; npm run typecheck; npm test`

Expected: all exit 0.

```powershell
git add drizzle.config.ts drizzle src/db tests/integration package.json package-lock.json
git commit -m "feat: add core database schema"
```

---

### Task 3: Authentication and role authorization

**Files:**
- Create: `src/modules/auth/auth.ts`
- Create: `src/modules/auth/password.ts`
- Create: `src/modules/auth/permissions.ts`
- Create: `src/modules/auth/index.ts`
- Create: `src/app/login/page.tsx`
- Create: `src/app/api/auth/[...nextauth]/route.ts`
- Create: `src/middleware.ts`
- Create: `scripts/create-admin.ts`
- Create: `tests/unit/permissions.test.ts`
- Create: `tests/e2e/auth.spec.ts`

**Interfaces:**
- Produces: `requireUser(): Promise<{ id: string; role: "ADMIN" | "SALES" }>`.
- Produces: `requireAdmin(): Promise<{ id: string; role: "ADMIN" }>`.
- Produces: `canManageCustomer(actor, ownerId): boolean`.

- [ ] **Step 1: Install authentication dependencies**

Run: `npm install next-auth @node-rs/argon2`

- [ ] **Step 2: Write failing permission tests**

```ts
// tests/unit/permissions.test.ts
import { describe, expect, it } from "vitest";
import { canManageCustomer } from "@/modules/auth/permissions";

describe("customer authorization", () => {
  it("allows admins to manage any customer", () => {
    expect(canManageCustomer({ id: "admin", role: "ADMIN" }, "sales-1")).toBe(true);
  });

  it("allows sales users to manage only owned customers", () => {
    expect(canManageCustomer({ id: "sales-1", role: "SALES" }, "sales-1")).toBe(true);
    expect(canManageCustomer({ id: "sales-1", role: "SALES" }, "sales-2")).toBe(false);
  });
});
```

- [ ] **Step 3: Verify failure**

Run: `npm test -- tests/unit/permissions.test.ts`

Expected: FAIL because `permissions.ts` does not exist.

- [ ] **Step 4: Implement authentication and authorization**

```ts
// src/modules/auth/permissions.ts
export type Actor = { id: string; role: "ADMIN" | "SALES" };

export function canManageCustomer(actor: Actor, ownerId: string): boolean {
  return actor.role === "ADMIN" || actor.id === ownerId;
}
```

Configure Auth.js credentials login to look up an active user by normalized email and verify Argon2id password hashes. Protect every route except `/login` and the Auth.js callback. Implement `create-admin.ts` so the initial admin password is accepted only through a masked prompt or environment variable and is never logged.

- [ ] **Step 5: Test login and role enforcement**

Run:

```powershell
npm test -- tests/unit/permissions.test.ts
npm run test:e2e -- tests/e2e/auth.spec.ts
```

Expected: invalid credentials stay on login; a sales user receives 403 from an admin-only action; an administrator succeeds.

- [ ] **Step 6: Verify and commit**

Run: `npm run lint; npm run typecheck; npm test`

```powershell
git add src/modules/auth src/app/login src/app/api/auth src/middleware.ts scripts tests
git commit -m "feat: add staff authentication and roles"
```

---

### Task 4: Audit log and future CRM contracts

**Files:**
- Create: `src/modules/audit/service.ts`
- Create: `src/modules/audit/index.ts`
- Create: `src/modules/integrations/crm-contract.ts`
- Create: `src/modules/integrations/index.ts`
- Create: `tests/integration/audit.test.ts`
- Create: `tests/unit/crm-contract.test.ts`

**Interfaces:**
- Produces: `appendAuditEvent(input: AuditInput, tx?: DbTransaction): Promise<void>`.
- Produces: `CrmConnector` with `pullCustomers(cursor?)`, `pushCustomer(customerId)`, and `verifyWebhook(headers, rawBody)`.
- No concrete CRM connection, credential UI, webhook endpoint, or synchronization job is implemented in this milestone.

- [ ] **Step 1: Write the failing append-only audit test**

```ts
// tests/integration/audit.test.ts
import { expect, it } from "vitest";
import { appendAuditEvent } from "@/modules/audit";
import { db } from "@/db/client";
import { auditEvents } from "@/db/schema";

it("records actor, action and entity", async () => {
  await appendAuditEvent({
    actorId: "00000000-0000-0000-0000-000000000001",
    action: "CUSTOMER_CREATED",
    entityType: "CUSTOMER",
    entityId: "00000000-0000-0000-0000-000000000002",
    metadata: { source: "WEB" },
  });
  const rows = await db.select().from(auditEvents);
  expect(rows.at(-1)?.action).toBe("CUSTOMER_CREATED");
});
```

- [ ] **Step 2: Verify failure**

Run: `npm run test:integration -- tests/integration/audit.test.ts`

Expected: FAIL because the audit service does not exist.

- [ ] **Step 3: Implement audit and the CRM boundary**

```ts
// src/modules/integrations/crm-contract.ts
export type SyncPage<T> = { items: T[]; nextCursor: string | null };

export interface CrmConnector {
  pullCustomers(cursor?: string): Promise<SyncPage<{ externalId: string; name: string }>>;
  pushCustomer(customerId: string): Promise<{ externalId: string }>;
  verifyWebhook(headers: Headers, rawBody: Uint8Array): Promise<boolean>;
}
```

Implement `appendAuditEvent` as an insert-only service. Do not export update or delete functions for audit events.

- [ ] **Step 4: Verify and commit**

Run: `npm run test:integration -- tests/integration/audit.test.ts; npm test -- tests/unit/crm-contract.test.ts; npm run typecheck`

Expected: all pass.

```powershell
git add src/modules/audit src/modules/integrations tests
git commit -m "feat: add audit trail and CRM integration boundary"
```

---

### Task 5: Customer and contact management

**Files:**
- Create: `src/modules/customers/schemas.ts`
- Create: `src/modules/customers/repository.ts`
- Create: `src/modules/customers/service.ts`
- Create: `src/modules/customers/index.ts`
- Create: `src/app/(workspace)/customers/page.tsx`
- Create: `src/app/(workspace)/customers/new/page.tsx`
- Create: `src/app/(workspace)/customers/[id]/page.tsx`
- Create: `src/app/(workspace)/customers/actions.ts`
- Create: `tests/unit/customer-schema.test.ts`
- Create: `tests/integration/customer-service.test.ts`
- Create: `tests/e2e/customers.spec.ts`

**Interfaces:**
- Produces: `createCustomer(actor, input): Promise<Customer>`.
- Produces: `updateCustomer(actor, customerId, input): Promise<Customer>`.
- Produces: `addContact(actor, customerId, input): Promise<Contact>`.
- Produces: `listVisibleCustomers(actor, query): Promise<CustomerSummary[]>`.

- [ ] **Step 1: Write failing input validation tests**

```ts
// tests/unit/customer-schema.test.ts
import { expect, it } from "vitest";
import { customerInput } from "@/modules/customers/schemas";

it("requires a name and ISO country code", () => {
  expect(customerInput.safeParse({ name: "", countryCode: "UK" }).success).toBe(false);
  expect(customerInput.safeParse({ name: "Love Luxury", countryCode: "GB" }).success).toBe(true);
});
```

- [ ] **Step 2: Verify failure**

Run: `npm test -- tests/unit/customer-schema.test.ts`

Expected: FAIL because the schema does not exist.

- [ ] **Step 3: Implement schema and transactional services**

```ts
// src/modules/customers/schemas.ts
import { z } from "zod";

export const customerInput = z.object({
  name: z.string().trim().min(1).max(200),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  city: z.string().trim().max(120).optional(),
  website: z.string().url().optional().or(z.literal("")),
  ownerId: z.string().uuid(),
  notes: z.string().max(5000).optional(),
});
```

Implement authorization in the service, not only in the UI. Create the customer and `CUSTOMER_CREATED` audit event in one transaction. Normalize email to lowercase and reject duplicate contact email within one customer.

- [ ] **Step 4: Build server-rendered list, create, and detail pages**

Use server actions that call `requireUser`, parse `FormData` with `customerInput`, return field errors, and redirect only after a successful transaction. The detail page shows contacts and notes. Do not render links for orders or background checks until those routes exist.

- [ ] **Step 5: Verify customer workflows**

Run:

```powershell
npm test -- tests/unit/customer-schema.test.ts
npm run test:integration -- tests/integration/customer-service.test.ts
npm run test:e2e -- tests/e2e/customers.spec.ts
```

Expected: admin can assign any active sales user; sales users create owned customers and cannot edit another user's customer.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/customers 'src/app/(workspace)/customers' tests
git commit -m "feat: add customer and contact management"
```

---

### Task 6: Product, company, bank, and PI template settings

**Files:**
- Create: `src/modules/products/schemas.ts`
- Create: `src/modules/products/service.ts`
- Create: `src/modules/products/index.ts`
- Create: `src/modules/settings/schemas.ts`
- Create: `src/modules/settings/service.ts`
- Create: `src/modules/settings/index.ts`
- Create: `src/lib/storage.ts`
- Create: `src/app/(workspace)/products/page.tsx`
- Create: `src/app/(workspace)/admin/settings/page.tsx`
- Create: `tests/unit/product-schema.test.ts`
- Create: `tests/integration/settings-service.test.ts`

**Interfaces:**
- Produces: `listActiveProducts(): Promise<Product[]>`.
- Produces: `getActiveCompanySettings(): Promise<CompanySettings>`.
- Produces: `listActiveBankAccounts(): Promise<BankAccount[]>`.
- Produces: `getActivePiTemplate(): Promise<PiTemplate>`.
- Produces: `putPrivateObject(key, body, contentType)` and `getPrivateObject(key)`.

- [ ] **Step 1: Write failing validation and authorization tests**

```ts
// tests/unit/product-schema.test.ts
import { expect, it } from "vitest";
import { productInput } from "@/modules/products/schemas";

it("requires SKU, English name and non-negative unit price", () => {
  const result = productInput.safeParse({ sku: "INNER-001", nameEn: "Bag insert", currency: "USD", unitPriceMinor: 2500 });
  expect(result.success).toBe(true);
});
```

Integration assertions must prove a sales user receives `FORBIDDEN` when calling settings mutations and that no settings row or file metadata is changed.

- [ ] **Step 2: Implement services and private object storage**

Use Zod schemas for product, company, bank, and PI template metadata. The storage adapter creates presigned download URLs only after application authorization; bucket objects are never public. A template upload writes the object first, then records metadata; if the database transaction fails, delete the newly uploaded orphan object.

- [ ] **Step 3: Build product and admin settings pages**

Products support create, edit, activate, and deactivate. Settings support versioned company positioning, bank accounts, and one active PI Excel template. Do not expose secret storage keys or API credentials in rendered HTML.

- [ ] **Step 4: Verify and commit**

Run: `npm test; npm run test:integration -- tests/integration/settings-service.test.ts; npm run typecheck`

Expected: all pass.

```powershell
git add src/modules/products src/modules/settings src/lib/storage.ts 'src/app/(workspace)/products' 'src/app/(workspace)/admin/settings' tests
git commit -m "feat: add products and protected company settings"
```

---

### Task 7: Deterministic PI calculation and draft lifecycle

**Files:**
- Create: `src/lib/money.ts`
- Create: `src/modules/pi/types.ts`
- Create: `src/modules/pi/schemas.ts`
- Create: `src/modules/pi/calculation.ts`
- Create: `src/modules/pi/numbering.ts`
- Create: `src/modules/pi/service.ts`
- Create: `src/modules/pi/index.ts`
- Create: `tests/unit/pi-calculation.test.ts`
- Create: `tests/unit/pi-schema.test.ts`
- Create: `tests/integration/pi-service.test.ts`

**Interfaces:**
- Produces: `calculatePi(input: PiCalculationInput): PiTotals`.
- Produces: `createPiDraft(actor, input): Promise<Pi>`.
- Produces: `updatePiDraft(actor, piId, input): Promise<Pi>`.
- Produces: `nextPiNumber(tx, date): Promise<string>` using `PI-YYYYMMDD-NNNN`.

- [ ] **Step 1: Write failing calculation tests**

```ts
// tests/unit/pi-calculation.test.ts
import { expect, it } from "vitest";
import { calculatePi } from "@/modules/pi/calculation";

it("calculates integer minor-unit totals", () => {
  expect(calculatePi({
    currency: "USD",
    lines: [
      { quantity: 3, unitPriceMinor: 1299 },
      { quantity: 2, unitPriceMinor: 2500 },
    ],
    shippingMinor: 1800,
    discountMinor: 500,
  })).toEqual({ subtotalMinor: 8897, shippingMinor: 1800, discountMinor: 500, totalMinor: 10197 });
});

it("rejects mixed currencies before calculation", () => {
  expect(() => calculatePi({ currency: "USD", lines: [], shippingMinor: -1, discountMinor: 0 })).toThrow("shippingMinor");
});
```

- [ ] **Step 2: Verify failure**

Run: `npm test -- tests/unit/pi-calculation.test.ts`

Expected: FAIL because calculation module does not exist.

- [ ] **Step 3: Implement minimal calculation**

```ts
// src/modules/pi/calculation.ts
import type { PiCalculationInput, PiTotals } from "./types";

export function calculatePi(input: PiCalculationInput): PiTotals {
  if (!Number.isSafeInteger(input.shippingMinor) || input.shippingMinor < 0) throw new Error("shippingMinor must be a non-negative integer");
  if (!Number.isSafeInteger(input.discountMinor) || input.discountMinor < 0) throw new Error("discountMinor must be a non-negative integer");
  const subtotalMinor = input.lines.reduce((sum, line) => {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) throw new Error("quantity must be a positive integer");
    if (!Number.isSafeInteger(line.unitPriceMinor) || line.unitPriceMinor < 0) throw new Error("unitPriceMinor must be a non-negative integer");
    return sum + line.quantity * line.unitPriceMinor;
  }, 0);
  const totalMinor = subtotalMinor + input.shippingMinor - input.discountMinor;
  if (totalMinor < 0) throw new Error("totalMinor cannot be negative");
  return { subtotalMinor, shippingMinor: input.shippingMinor, discountMinor: input.discountMinor, totalMinor };
}
```

- [ ] **Step 4: Implement draft service and numbering**

Parse all inputs with Zod. Resolve customer, bank account, company settings, and product records server-side. Snapshot names, addresses, bank details, SKU descriptions, unit prices, and company settings into PI tables so later master-data edits do not rewrite historical documents. Create or update draft plus audit event in one transaction.

- [ ] **Step 5: Verify lifecycle rules**

Run:

```powershell
npm test -- tests/unit/pi-calculation.test.ts tests/unit/pi-schema.test.ts
npm run test:integration -- tests/integration/pi-service.test.ts
```

Expected: concurrent PI creation produces unique numbers; formal PI cannot be mutated; unauthorized users receive `FORBIDDEN`; totals match stored lines.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/money.ts src/modules/pi tests
git commit -m "feat: add deterministic PI drafts and totals"
```

---

### Task 8: PI editor, validation, Excel export, and immutable versions

**Files:**
- Create: `src/modules/pi/export/excel.ts`
- Create: `src/modules/pi/formalize.ts`
- Create: `src/app/(workspace)/pis/page.tsx`
- Create: `src/app/(workspace)/pis/new/page.tsx`
- Create: `src/app/(workspace)/pis/[id]/page.tsx`
- Create: `src/app/(workspace)/pis/[id]/actions.ts`
- Create: `src/app/(workspace)/pis/[id]/download/[version]/route.ts`
- Create: `tests/unit/pi-export.test.ts`
- Create: `tests/integration/pi-formalize.test.ts`
- Create: `tests/e2e/pi.spec.ts`
- Create: `tests/helpers/pi-fixtures.ts`
- Create: `tests/fixtures/pi-template.xlsx`

**Interfaces:**
- Produces: `validateFormalPi(pi): FormalPiIssue[]`.
- Produces: `renderPiWorkbook(template, pi): Promise<Buffer>`.
- Produces: `formalizePi(actor, piId): Promise<PiVersion>`.

- [ ] **Step 1: Install Excel dependency and write failing formalization test**

Run: `npm install exceljs`

```ts
// tests/integration/pi-formalize.test.ts
import { expect, it } from "vitest";
import { formalizePi } from "@/modules/pi/formalize";
import { createPiDraftFixture, salesActor } from "../helpers/pi-fixtures";

it("refuses export when payment terms are missing", async () => {
  const pi = await createPiDraftFixture({ paymentTerms: "" });
  await expect(formalizePi(salesActor, pi.id)).rejects.toMatchObject({
    code: "PI_INCOMPLETE",
    fields: expect.arrayContaining(["paymentTerms"]),
  });
});
```

Create `tests/helpers/pi-fixtures.ts` with a seeded active user, customer, company settings, bank account, product, template metadata, and `createPiDraftFixture(overrides)` that returns a valid draft except for explicitly overridden fields.

- [ ] **Step 2: Verify failure**

Run: `npm run test:integration -- tests/integration/pi-formalize.test.ts`

Expected: FAIL because `formalizePi` does not exist.

- [ ] **Step 3: Implement explicit completeness validation**

```ts
// excerpt: src/modules/pi/formalize.ts
const requiredFields = [
  "customerName", "billingAddress", "currency", "tradeTerms",
  "paymentTerms", "bankAccountId", "deliveryEstimate",
] as const;

export function validateFormalPi(pi: FormalPiCandidate): FormalPiIssue[] {
  const issues = requiredFields.flatMap((field) => pi[field] ? [] : [{ field, message: `${field} is required` }]);
  if (pi.lines.length === 0) issues.push({ field: "lines", message: "At least one line is required" });
  return issues;
}
```

- [ ] **Step 4: Implement workbook rendering and immutable version transaction**

Use named cells/ranges in the fixture and real company template rather than hard-coded visual coordinates where possible. Rendering must write PI number, date, customer snapshot, bank snapshot, lines, subtotal, shipping, discount, and total. Formula cells may be included for human visibility, but values written from `calculatePi` remain authoritative.

`formalizePi` must: lock the PI row; re-read current draft; validate; calculate; render; upload to a unique version key; insert `pi_versions`; set status `FORMAL`; and append `PI_FORMALIZED`. If upload or transaction fails, remove the orphan object. Re-export after editing must clone the formal PI into a new draft and create version `N+1`; it must never replace a prior object key.

- [ ] **Step 5: Build editor and download authorization**

The editor supports customer selection, product rows, quantity, integer-minor-unit price input through a decimal UI parser, shipping, discount, trade terms, payment terms, delivery estimate, bank account selection, save draft, preview totals, and formalize. The download route calls `requireUser`, checks ownership/admin permission, and returns a short-lived signed object URL or streams the authorized file.

- [ ] **Step 6: Run focused and end-to-end tests**

Run:

```powershell
npm test -- tests/unit/pi-export.test.ts
npm run test:integration -- tests/integration/pi-formalize.test.ts
npm run test:e2e -- tests/e2e/pi.spec.ts
```

Expected: a valid PI downloads as a readable workbook with exact totals; missing fields block export; a second formalization produces a second immutable version; another sales user cannot download it.

- [ ] **Step 7: Full milestone verification**

Run:

```powershell
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:e2e
npm run build
```

Expected: every command exits 0. Manually open the exported workbook in Excel or LibreOffice and compare it with the approved company PI template.

- [ ] **Step 8: Commit**

```powershell
git add src/modules/pi 'src/app/(workspace)/pis' tests package.json package-lock.json
git commit -m "feat: export immutable PI workbook versions"
```

---

## Milestone Acceptance

This plan is complete only when:

- An administrator can create the five users, maintain products, company data, bank accounts, and the active PI template.
- A sales user can create an owned customer and contact, then create, save, validate, formalize, and download a PI.
- Stored and exported totals match deterministic tests.
- Unauthorized settings changes and cross-owner customer/PI access are rejected server-side.
- Formal PI versions and relevant audit events are immutable and traceable.
- CRM has a typed connector boundary and external ID tables, but no nonfunctional fake CRM integration is shown to users.
- Background investigation, logistics, performance scoring, WhatsApp capture, commercial billing, and multi-tenancy remain outside this milestone.

## Follow-on Plans

After this milestone passes user acceptance, write separate implementation plans in this order:

1. `background-investigation.md`: search adapter, company identity confirmation, source evidence, 16-section report, AI gateway, and human approval.
2. `logistics-comparison.md`: Excel field mapping, normalized quotes, manual quote input, comparison, and individual carrier API adapters.
3. `internal-release-hardening.md`: backups, monitoring, deployment runbook, restore drill, five-user acceptance, and production migration.

CRM synchronization and staff performance metrics require their own later specifications after the target CRM and metric policy are selected.
