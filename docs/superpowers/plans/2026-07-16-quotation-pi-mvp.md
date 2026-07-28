# Quotation and PI MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an internal web tool that creates, saves, previews, versions, and exports quotations and proforma invoices as Excel and PDF.

**Architecture:** Use a modular Next.js TypeScript application with server-side business services, SQLite for the internal MVP, and private filesystem storage for images, templates, and generated files. A single immutable document snapshot feeds the browser preview, Excel renderer, and PDF renderer; all money is calculated by one deterministic module before rendering.

**Tech Stack:** Next.js App Router, TypeScript, React, Tailwind CSS, Drizzle ORM, SQLite, Zod, Vitest, Playwright, ExcelJS, `@react-pdf/renderer`.

## Global Constraints

- The MVP is reachable only through an internal fixed URL and has no login or role system.
- The app must not be deployed as a public internet service while authentication is absent.
- Document types are `QUOTATION` and `PI`; PI output title is `PROFORMA INVOICE`, never CI.
- Quotations show product images; PI output never shows product images.
- Both document types export Excel and PDF from the same immutable snapshot.
- One document uses exactly one currency; money is stored as integer minor units and rounded to two decimal places at input boundaries.
- Formula: `subtotal = sum(quantity × unitPrice)`, `total = subtotal + freight + otherFees - discount`.
- Missing formal-export fields may exist in drafts but must block export.
- Every formal export creates a new immutable business version and never overwrites an older file.
- Bank information is PI-only, disabled by default, and requires a selected preset account when enabled.
- Customer records are created or updated from the document editor; the MVP has no standalone full customer-management page.
- Products are maintained one by one; the MVP has no product spreadsheet import.
- The editable source PI Excel template, company data, sample products, and test bank data are external acceptance inputs.

---

## File and Module Map

```text
src/app/                         routes and server-rendered pages
src/db/                          schema, client, migrations, seed
src/modules/settings/            company, payment, bank and template settings
src/modules/customers/           customer search and upsert-from-document
src/modules/products/            product CRUD, search and image metadata
src/modules/documents/           document lifecycle, snapshots and versions
src/modules/documents/calculation.ts deterministic totals
src/modules/documents/validation.ts formal-export validation
src/modules/documents/export/    Excel and PDF renderers
src/lib/storage.ts               private local-file adapter
src/lib/money.ts                 decimal/minor-unit conversion
tests/unit/                      pure rules and render tests
tests/integration/               database and storage workflows
tests/e2e/                       browser acceptance workflows
```

The route layer must call module services and must not contain calculation, numbering, versioning, or file-rendering rules.

---

### Task 1: Application foundation and deterministic test harness

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `vitest.config.ts`
- Create: `playwright.config.ts`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/globals.css`
- Create: `src/lib/env.ts`
- Create: `tests/unit/smoke.test.ts`

**Interfaces:**
- Produces: validated `env` with `DATABASE_URL`, `PRIVATE_STORAGE_DIR`, and `INTERNAL_DEPLOYMENT_ACKNOWLEDGED`.
- Produces: scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:integration`, and `test:e2e`.

- [ ] **Step 1: Scaffold the application and install dependencies**

Run:

```powershell
npm init -y
npm install next react react-dom drizzle-orm better-sqlite3 zod exceljs @react-pdf/renderer
npm install -D typescript @types/node @types/react @types/react-dom @types/better-sqlite3 drizzle-kit tsx vitest playwright eslint eslint-config-next tailwindcss postcss autoprefixer
```

Expected: dependency installation exits 0 without replacing the existing `docs` directory. Create the configuration and starter files listed above explicitly; do not run a scaffold command against the non-empty workspace root.

- [ ] **Step 2: Write the failing environment test**

```ts
// tests/unit/smoke.test.ts
import { describe, expect, it } from "vitest";
import { parseEnv } from "@/lib/env";

describe("environment", () => {
  it("refuses an unacknowledged no-auth deployment", () => {
    expect(() => parseEnv({
      DATABASE_URL: "file:./data/app.db",
      PRIVATE_STORAGE_DIR: "./data/files",
      INTERNAL_DEPLOYMENT_ACKNOWLEDGED: "false",
    })).toThrow("internal deployment acknowledgement");
  });
});
```

- [ ] **Step 3: Run the test and verify failure**

Run: `npm test -- tests/unit/smoke.test.ts`

Expected: FAIL because `src/lib/env.ts` does not exist.

- [ ] **Step 4: Implement strict environment parsing**

```ts
// src/lib/env.ts
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().startsWith("file:"),
  PRIVATE_STORAGE_DIR: z.string().min(1),
  INTERNAL_DEPLOYMENT_ACKNOWLEDGED: z.literal("true"),
});

export function parseEnv(input: Record<string, string | undefined>) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error("Invalid environment or missing internal deployment acknowledgement");
  return result.data;
}
```

Create `.env.example` with local non-secret paths and the acknowledgement set to `false`, forcing the deployer to opt in deliberately.

- [ ] **Step 5: Verify foundation**

Run: `npm run typecheck; npm test -- tests/unit/smoke.test.ts; npm run build`

Expected: all commands exit 0 and the home page renders links for “新建单据”, “历史记录”, and “简易设置”.

- [ ] **Step 6: Commit**

```powershell
git add package.json package-lock.json tsconfig.json next.config.ts vitest.config.ts playwright.config.ts .env.example .gitignore src tests
git commit -m "chore: scaffold quotation and PI MVP"
```

---

### Task 2: Database schema, private storage, and seed data

**Files:**
- Create: `drizzle.config.ts`
- Create: `src/db/schema.ts`
- Create: `src/db/client.ts`
- Create: `src/db/migrate.ts`
- Create: `src/db/seed.ts`
- Create: `src/lib/storage.ts`
- Create: `tests/integration/database.test.ts`
- Create: `tests/integration/storage.test.ts`

**Interfaces:**
- Produces: tables `company_settings`, `customers`, `products`, `payment_terms`, `bank_accounts`, `document_templates`, `documents`, `document_lines`, and `document_versions`.
- Produces: `putPrivateFile(key, bytes)`, `readPrivateFile(key)`, and `deletePrivateFile(key)`.

- [ ] **Step 1: Write failing persistence tests**

```ts
// tests/integration/storage.test.ts
import { expect, it } from "vitest";
import { putPrivateFile, readPrivateFile } from "@/lib/storage";

it("round-trips a private file without a public URL", async () => {
  await putPrivateFile("products/demo.txt", Buffer.from("demo"));
  expect((await readPrivateFile("products/demo.txt")).toString()).toBe("demo");
});
```

```ts
// tests/integration/database.test.ts
import { expect, it } from "vitest";
import { db } from "@/db/client";
import { products } from "@/db/schema";

it("enforces unique product codes", async () => {
  await db.insert(products).values({ id: "p1", code: "SKU-001", nameEn: "Insert", unit: "PCS", active: true });
  await expect(db.insert(products).values({ id: "p2", code: "SKU-001", nameEn: "Other", unit: "PCS", active: true })).rejects.toThrow();
});
```

- [ ] **Step 2: Verify the tests fail**

Run: `npm run test:integration -- tests/integration/database.test.ts tests/integration/storage.test.ts`

Expected: FAIL because database and storage modules do not exist.

- [ ] **Step 3: Implement schema invariants**

Use SQLite text IDs, ISO timestamps, integer minor-unit money, and JSON text only for immutable snapshots. Define `documents.type` as `QUOTATION | PI`, `status` as `DRAFT | EXPORTED`, and a unique `(documentId, version)` index on `document_versions`. Define a unique index on `products.code` and unique document number.

Implement storage with `path.resolve(root, key)` and reject any resolved path that is outside `PRIVATE_STORAGE_DIR`; write via a temporary file followed by atomic rename.

- [ ] **Step 4: Add migration and seed commands**

Add scripts:

```json
{
  "db:generate": "drizzle-kit generate",
  "db:migrate": "tsx src/db/migrate.ts",
  "db:seed": "tsx src/db/seed.ts"
}
```

Seed one company setting, two payment terms, one disabled sample bank account, and five non-sensitive sample products.

- [ ] **Step 5: Verify persistence**

Run: `npm run db:generate; npm run db:migrate; npm run db:seed; npm run test:integration`

Expected: migrations and seed are repeatable, unique constraints work, and storage traversal such as `../secret` is rejected.

- [ ] **Step 6: Commit**

```powershell
git add drizzle.config.ts src/db src/lib/storage.ts tests package.json package-lock.json
git commit -m "feat: add MVP persistence and private file storage"
```

---

### Task 3: Money calculation and formal-export validation

**Files:**
- Create: `src/lib/money.ts`
- Create: `src/modules/documents/types.ts`
- Create: `src/modules/documents/calculation.ts`
- Create: `src/modules/documents/validation.ts`
- Create: `tests/unit/money.test.ts`
- Create: `tests/unit/document-calculation.test.ts`
- Create: `tests/unit/document-validation.test.ts`
- Create: `tests/helpers/document-fixtures.ts`

**Interfaces:**
- Produces: `parseMoney(value: string): number` returning integer minor units.
- Produces: `calculateTotals(input: CalculationInput): DocumentTotals`.
- Produces: `validateForExport(snapshot: DocumentSnapshot): ValidationIssue[]`.

- [ ] **Step 1: Write failing calculation tests**

```ts
// tests/unit/document-calculation.test.ts
import { expect, it } from "vitest";
import { calculateTotals } from "@/modules/documents/calculation";

it("calculates one authoritative total", () => {
  expect(calculateTotals({
    lines: [{ quantity: 3, unitPriceMinor: 1299 }, { quantity: 2, unitPriceMinor: 2500 }],
    freightMinor: 1800,
    otherFeesMinor: 300,
    discountMinor: 500,
  })).toEqual({ subtotalMinor: 8897, freightMinor: 1800, otherFeesMinor: 300, discountMinor: 500, totalMinor: 10497 });
});

it("rejects a negative total", () => {
  expect(() => calculateTotals({ lines: [], freightMinor: 0, otherFeesMinor: 0, discountMinor: 1 })).toThrow("negative");
});
```

```ts
// tests/unit/document-validation.test.ts
import { expect, it } from "vitest";
import { validateForExport } from "@/modules/documents/validation";
import { validPiSnapshot } from "../helpers/document-fixtures";

it("requires a bank account only when PI bank display is enabled", () => {
  const issues = validateForExport({ ...validPiSnapshot, showBank: true, bank: null });
  expect(issues.map((x) => x.field)).toContain("bank");
});
```

- [ ] **Step 2: Verify failure**

Run: `npm test -- tests/unit/money.test.ts tests/unit/document-calculation.test.ts tests/unit/document-validation.test.ts`

Expected: FAIL because the modules do not exist.

- [ ] **Step 3: Implement strict types and rules**

Define `DocumentSnapshot` with explicit seller, buyer, terms, lines, totals, optional bank, and `productImageKey` on lines. `validateForExport` must require buyer company, document date, currency, at least one line, code, positive quantity, non-negative unit price, and a non-negative total. It must reject any PI snapshot containing rendered image data and any quotation/PI with mixed line currencies.

Create `tests/helpers/document-fixtures.ts` with fully populated `validPiSnapshot`, `validQuotationSnapshot`, `validQuotationInput`, and `validDraftId` exports. Each fixture uses USD, one `BAG-001` product, a real ISO date, non-sensitive seller/buyer data, and totals calculated through `calculateTotals`; later tasks import these fixtures instead of redefining them.

- [ ] **Step 4: Verify pure business rules**

Run: `npm test -- tests/unit/money.test.ts tests/unit/document-calculation.test.ts tests/unit/document-validation.test.ts`

Expected: PASS for decimal parsing, rounding, totals, bank conditionality, and PI image exclusion.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/money.ts src/modules/documents tests/unit
git commit -m "feat: add deterministic document calculations"
```

---

### Task 4: Settings and product maintenance

**Files:**
- Create: `src/modules/settings/schemas.ts`
- Create: `src/modules/settings/service.ts`
- Create: `src/modules/products/schemas.ts`
- Create: `src/modules/products/service.ts`
- Create: `src/app/settings/page.tsx`
- Create: `src/app/settings/actions.ts`
- Create: `src/app/api/product-images/[id]/route.ts`
- Create: `tests/integration/settings-products.test.ts`
- Create: `tests/e2e/settings.spec.ts`

**Interfaces:**
- Produces: `getSettings()`, `updateCompanySettings(input)`, `savePaymentTerm(input)`, `saveBankAccount(input)`, and `setActiveTemplate(input)`.
- Produces: `createProduct(input)`, `updateProduct(id, input)`, `setProductActive(id, active)`, and `searchProducts(query)`.

- [ ] **Step 1: Write failing service tests**

```ts
// tests/integration/settings-products.test.ts
import { expect, it } from "vitest";
import { createProduct, searchProducts } from "@/modules/products/service";

it("searches active products by code and names", async () => {
  await createProduct({ code: "BAG-001", nameEn: "Bag organizer", nameZh: "包中包", unit: "PCS" });
  expect((await searchProducts("BAG")).map((p) => p.code)).toContain("BAG-001");
  expect((await searchProducts("包中包")).map((p) => p.code)).toContain("BAG-001");
});
```

- [ ] **Step 2: Verify failure**

Run: `npm run test:integration -- tests/integration/settings-products.test.ts`

Expected: FAIL because services do not exist.

- [ ] **Step 3: Implement validated services**

Validate product codes as trimmed uppercase strings, reject duplicates, store image metadata after `putPrivateFile` succeeds, and remove orphan images if the database write fails. Bank accounts are disabled by default and store every field required by the PRD. Payment terms store a short label and editable English body.

- [ ] **Step 4: Build the simple settings UI**

Create sections for company, products, payment terms, banks, defaults, and templates. Show a persistent warning: “MVP 无账号权限，仅限受控内网使用”. Product forms support one-image upload, edit, enable, and disable; do not add spreadsheet import.

- [ ] **Step 5: Verify settings workflows**

Run: `npm run test:integration -- tests/integration/settings-products.test.ts; npm run test:e2e -- tests/e2e/settings.spec.ts`

Expected: company values persist, duplicate SKU is rejected, disabled products disappear from new-document search, and image access works only through the application route.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/settings src/modules/products src/app/settings src/app/api/product-images tests
git commit -m "feat: add settings and product maintenance"
```

---

### Task 5: Customer reuse and document draft lifecycle

**Files:**
- Create: `src/modules/customers/schemas.ts`
- Create: `src/modules/customers/service.ts`
- Create: `src/modules/documents/schemas.ts`
- Create: `src/modules/documents/numbering.ts`
- Create: `src/modules/documents/snapshot.ts`
- Create: `src/modules/documents/service.ts`
- Create: `tests/integration/document-service.test.ts`
- Create: `tests/unit/document-numbering.test.ts`

**Interfaces:**
- Produces: `searchCustomers(query)`, `upsertCustomerFromDocument(input)`.
- Produces: `createDraft(input)`, `updateDraft(id, input)`, `getDocument(id)`, `listDocuments(filters)`, and `copyDocument(id)`.
- Produces: number formats `QT-YYYYMMDD-NNNN` and `PI-YYYYMMDD-NNNN`.

- [ ] **Step 1: Write failing lifecycle tests**

```ts
// tests/integration/document-service.test.ts
import { expect, it } from "vitest";
import { createDraft, copyDocument } from "@/modules/documents/service";

it("snapshots master data and gives copies new numbers", async () => {
  const original = await createDraft(validQuotationInput);
  const copied = await copyDocument(original.id);
  expect(copied.number).not.toBe(original.number);
  expect(copied.status).toBe("DRAFT");
  expect(copied.snapshot.lines[0].productCode).toBe(original.snapshot.lines[0].productCode);
});
```

- [ ] **Step 2: Verify failure**

Run: `npm run test:integration -- tests/integration/document-service.test.ts`

Expected: FAIL because document services do not exist.

- [ ] **Step 3: Implement transactional draft services**

Create or update the customer in the same transaction as the document. Resolve current company, product, terms, and bank records server-side; write their values into the snapshot. Generate the next number inside an immediate SQLite transaction. Recalculate totals server-side and ignore totals supplied by the browser.

- [ ] **Step 4: Verify snapshot invariance and concurrency**

Add assertions that editing a product or customer after draft creation does not change an existing snapshot, and that concurrent creation never duplicates numbers.

Run: `npm run test:integration -- tests/integration/document-service.test.ts; npm test -- tests/unit/document-numbering.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/customers src/modules/documents tests
git commit -m "feat: add customer reuse and document drafts"
```

---

### Task 6: Single-page editor and live preview

**Files:**
- Create: `src/app/documents/new/page.tsx`
- Create: `src/app/documents/[id]/page.tsx`
- Create: `src/app/documents/actions.ts`
- Create: `src/components/document/document-editor.tsx`
- Create: `src/components/document/product-search.tsx`
- Create: `src/components/document/line-items.tsx`
- Create: `src/components/document/totals.tsx`
- Create: `src/components/document/document-preview.tsx`
- Create: `src/components/document/unsaved-warning.tsx`
- Create: `tests/e2e/document-editor.spec.ts`

**Interfaces:**
- Consumes: product/customer searches and draft services from Tasks 4–5.
- Produces: browser workflow for creating, editing, previewing, and saving both document types.

- [ ] **Step 1: Write failing browser acceptance tests**

```ts
// tests/e2e/document-editor.spec.ts
import { expect, test } from "@playwright/test";

test("quotation shows images while PI does not", async ({ page }) => {
  await page.goto("/documents/new?type=QUOTATION");
  await page.getByLabel("产品搜索").fill("BAG-001");
  await page.getByRole("option", { name: "BAG-001 Bag organizer" }).click();
  await expect(page.getByTestId("preview-product-image")).toBeVisible();
  await page.getByLabel("单据类型").selectOption("PI");
  await expect(page.getByTestId("preview-product-image")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "PROFORMA INVOICE" })).toBeVisible();
});
```

- [ ] **Step 2: Verify failure**

Run: `npm run test:e2e -- tests/e2e/document-editor.spec.ts`

Expected: FAIL because the editor does not exist.

- [ ] **Step 3: Build the editor in focused components**

Use one form state containing buyer, lines, terms, bank selection, and fee strings. Convert money strings through `parseMoney`, display totals from `calculateTotals`, and send raw inputs to the server for authoritative recalculation. Hide product images and bank controls according to document type. Bank controls appear only for PI and default to off.

- [ ] **Step 4: Add save and unsaved-change behavior**

Save creates or updates a draft and returns field-specific Zod errors without losing input. Install a `beforeunload` handler only while local changes differ from the last saved state.

- [ ] **Step 5: Verify editor workflows**

Run: `npm run test:e2e -- tests/e2e/document-editor.spec.ts`

Expected: quotation and PI rules, live totals, customer reuse, product reorder/delete, conditional bank selection, and unsaved-change warning all pass.

- [ ] **Step 6: Commit**

```powershell
git add src/app/documents src/components/document tests/e2e/document-editor.spec.ts
git commit -m "feat: add quotation and PI editor"
```

---

### Task 7: Excel and PDF renderers

**Files:**
- Create: `src/modules/documents/export/excel.ts`
- Create: `src/modules/documents/export/pdf.tsx`
- Create: `src/modules/documents/export/content-model.ts`
- Create: `tests/fixtures/pi-template.xlsx`
- Create: `tests/fixtures/quotation-template.xlsx`
- Create: `tests/unit/excel-export.test.ts`
- Create: `tests/unit/pdf-export.test.ts`

**Interfaces:**
- Produces: `toExportContent(snapshot): ExportContent`.
- Produces: `renderExcel(templateBytes, snapshot): Promise<Buffer>`.
- Produces: `renderPdf(snapshot): Promise<Buffer>`.

- [ ] **Step 1: Add approved template fixtures**

Replace the test PI fixture with a sanitized copy of the editable company Excel template. Create the quotation fixture from the same visual system, adding a product-image column. Use named ranges for header fields and a named table for line items; do not rely solely on unexplained cell coordinates.

- [ ] **Step 2: Write failing renderer tests**

```ts
// tests/unit/excel-export.test.ts
import { expect, it } from "vitest";
import { renderExcel } from "@/modules/documents/export/excel";
import { validPiSnapshot } from "../helpers/document-fixtures";

it("renders PI without product images and with exact totals", async () => {
  const bytes = await renderExcel(piTemplate, validPiSnapshot);
  const workbook = await loadWorkbook(bytes);
  expect(workbook.getWorksheet(1)?.getCell("PI_TOTAL").value).toBe(104.97);
  expect(workbook.getImages()).toHaveLength(0);
});
```

```ts
// tests/unit/pdf-export.test.ts
import { expect, it } from "vitest";
import { renderPdf } from "@/modules/documents/export/pdf";
import { validQuotationSnapshot } from "../helpers/document-fixtures";

it("renders a valid A4 PDF", async () => {
  const bytes = await renderPdf(validQuotationSnapshot);
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
  expect(bytes.length).toBeGreaterThan(1000);
});
```

- [ ] **Step 3: Verify failure**

Run: `npm test -- tests/unit/excel-export.test.ts tests/unit/pdf-export.test.ts`

Expected: FAIL because renderers do not exist.

- [ ] **Step 4: Implement one shared export content model**

`toExportContent` must produce display strings for seller, buyer, dynamic unit-price heading, lines, totals, payment text, destination, and optional bank block. Both renderers consume only this model plus file bytes for allowed quotation product images. The PDF uses A4 pages with repeating table headers and must split long line tables across pages.

- [ ] **Step 5: Verify template requirements**

Assert `TOTAL LAGOS` never appears, the selected destination or `TOTAL AMOUNT` does appear, payment English is copied from the snapshot, PI contains zero product images, and quotation images remain inside table bounds.

Run: `npm test -- tests/unit/excel-export.test.ts tests/unit/pdf-export.test.ts`

Expected: PASS and generated fixtures open without repair warnings.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/documents/export tests/fixtures tests/unit
git commit -m "feat: render quotation and PI files"
```

---

### Task 8: Formal export transaction and immutable versions

**Files:**
- Create: `src/modules/documents/export/service.ts`
- Create: `src/app/documents/[id]/export/route.ts`
- Create: `src/app/documents/[id]/versions/[version]/[format]/route.ts`
- Create: `tests/integration/document-export.test.ts`
- Create: `tests/e2e/document-export.spec.ts`

**Interfaces:**
- Produces: `exportDocument(id): Promise<DocumentVersion>`.
- Produces: authorized-by-possession internal download routes for saved Excel/PDF versions.

- [ ] **Step 1: Write the failing export transaction test**

```ts
// tests/integration/document-export.test.ts
import { expect, it } from "vitest";
import { exportDocument } from "@/modules/documents/export/service";

it("creates immutable paired files and increments versions", async () => {
  const first = await exportDocument(validDraftId);
  const second = await exportDocument(validDraftId);
  expect(first.version).toBe(1);
  expect(second.version).toBe(2);
  expect(second.excelKey).not.toBe(first.excelKey);
  expect(second.pdfKey).not.toBe(first.pdfKey);
});
```

- [ ] **Step 2: Verify failure**

Run: `npm run test:integration -- tests/integration/document-export.test.ts`

Expected: FAIL because the export service does not exist.

- [ ] **Step 3: Implement formal export**

Within an immediate transaction, re-read the draft, rebuild its snapshot, validate it, calculate totals, reserve `version + 1`, render both formats, write each to unique keys, insert one version row containing both keys and the immutable snapshot, and set status to `EXPORTED`. If either write or database commit fails, delete newly written orphan files and leave the draft intact.

- [ ] **Step 4: Implement downloads and UI actions**

The export route returns validation issues as field paths or redirects to the version list on success. Download routes look up file keys by document/version/format and never accept an arbitrary storage path from the URL.

- [ ] **Step 5: Verify failure recovery and immutability**

Run: `npm run test:integration -- tests/integration/document-export.test.ts; npm run test:e2e -- tests/e2e/document-export.spec.ts`

Expected: missing fields block export, simulated second-file failure leaves no version or orphan, and later exports do not alter version 1 bytes or snapshot.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/documents/export/service.ts src/app/documents tests
git commit -m "feat: add immutable Excel and PDF export versions"
```

---

### Task 9: History, search, recovery, and production guardrails

**Files:**
- Create: `src/app/documents/page.tsx`
- Create: `src/components/document/document-list.tsx`
- Create: `src/components/document/version-list.tsx`
- Create: `src/app/health/route.ts`
- Create: `scripts/backup.ps1`
- Create: `docs/runbooks/internal-deployment.md`
- Create: `tests/e2e/history.spec.ts`
- Create: `tests/integration/recovery.test.ts`

**Interfaces:**
- Consumes: `listDocuments`, `getDocument`, `copyDocument`, and saved version metadata.
- Produces: searchable history UI, health endpoint, and internal backup/restore procedure.

- [ ] **Step 1: Write failing history tests**

```ts
// tests/e2e/history.spec.ts
import { expect, test } from "@playwright/test";

test("searches, copies, and opens an older version", async ({ page }) => {
  await page.goto("/documents?query=Buyer%20Ltd&type=PI");
  await expect(page.getByText("Buyer Ltd")).toBeVisible();
  await page.getByRole("button", { name: "复制为新单据" }).click();
  await expect(page).toHaveURL(/\/documents\/[^/]+$/);
  await expect(page.getByText("草稿")).toBeVisible();
});
```

- [ ] **Step 2: Verify failure**

Run: `npm run test:e2e -- tests/e2e/history.spec.ts`

Expected: FAIL because history UI does not exist.

- [ ] **Step 3: Build searchable history and version list**

Support query, type, and status filters. Show number, buyer, type, total, updated time, and status. Each detail page lists immutable versions with separate Excel and PDF downloads. Copy always opens a new draft with a new number.

- [ ] **Step 4: Add backup and deployment guardrails**

`scripts/backup.ps1` must stop writes, copy the SQLite database plus private storage directory into one timestamped backup directory, then resume the service. The runbook must state network allowlisting/reverse-proxy restriction, persistent volume paths, environment settings, backup schedule, restore commands, and the explicit prohibition on public deployment without authentication.

- [ ] **Step 5: Test recovery**

Create a document and version, run backup, restore into an empty temporary data directory, and assert the document snapshot and both exported files are byte-identical.

Run: `npm run test:integration -- tests/integration/recovery.test.ts; npm run test:e2e -- tests/e2e/history.spec.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/app/documents src/components/document src/app/health scripts docs/runbooks tests
git commit -m "feat: add document history and internal recovery"
```

---

### Task 10: Full acceptance and internal handoff

**Files:**
- Create: `tests/e2e/mvp-acceptance.spec.ts`
- Create: `docs/acceptance/quotation-pi-mvp.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: all MVP modules.
- Produces: repeatable acceptance evidence and an operator/user handoff.

- [ ] **Step 1: Encode the thirteen PRD acceptance criteria**

The Playwright suite must cover: no-login internal landing page; settings maintenance; quotation with image; PI without image; saved customer reuse; exact totals; optional PI bank block; paired Excel/PDF export; preview/export content agreement; incomplete-draft blocking; history search/copy/edit; immutable re-export; and the sanitized company-template scenario.

- [ ] **Step 2: Run static and automated verification**

Run:

```powershell
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:e2e
npm run build
```

Expected: every command exits 0 with no skipped MVP acceptance test.

- [ ] **Step 3: Perform document visual acceptance**

Generate the seven PRD inner-test scenarios. Open every Excel file in the company-standard spreadsheet application and every PDF in a standard PDF viewer. Record pass/fail for A4 pagination, text clipping, image bounds, dynamic trade-term heading, destination/total label, payment English, bank conditionality, and exact totals in `docs/acceptance/quotation-pi-mvp.md`.

- [ ] **Step 4: Perform restore drill**

Back up the acceptance dataset, delete only a disposable copy of the runtime data, restore the backup, and re-run the history and download acceptance tests.

Expected: all saved drafts and immutable version files remain available and byte-identical.

- [ ] **Step 5: Update handoff documentation**

README must include local setup, database migration/seed, internal deployment warning, settings workflow, template replacement, test commands, backup/restore links, and the list of external acceptance inputs from PRD section 18.

- [ ] **Step 6: Final verification and commit**

Run: `npm run lint; npm run typecheck; npm test; npm run test:integration; npm run test:e2e; npm run build`

Expected: all commands exit 0.

```powershell
git add README.md tests/e2e/mvp-acceptance.spec.ts docs/acceptance
git commit -m "test: complete quotation and PI MVP acceptance"
```

---

## Delivery Checkpoints

1. Tasks 1–3: foundation, persistence, and calculation rules approved.
2. Tasks 4–6: settings, product/customer reuse, and editor approved by two business users.
3. Tasks 7–8: real-template Excel/PDF exports and immutable versions approved.
4. Tasks 9–10: history, restore drill, internal deployment, and final business acceptance approved.

Development must pause at checkpoint 3 if the editable source templates and sanitized company data have not been supplied; renderers must not be declared complete using only the screenshot.
