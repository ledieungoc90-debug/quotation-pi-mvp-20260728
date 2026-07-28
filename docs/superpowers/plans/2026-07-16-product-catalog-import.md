# Product Catalog Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Import the confirmed baseball-cap PDF into a maintainable product library and let PI editors search products and auto-fill code, name, and image while preserving editable document snapshots.

**Architecture:** Extend the existing SQLite `products` table and product service, then add a catalog-specific PDF pipeline that renders pages, crops the fixed 4×2 grid, OCRs code labels, and produces a reviewable import preview. Store cropped images in existing private storage and upsert products transactionally by normalized code. Keep document lines as snapshots with an optional product ID so later product edits never mutate historical PI data.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 6, SQLite/better-sqlite3, Zod, Vitest, Playwright, `pdfjs-dist`, `@napi-rs/canvas`, `sharp`, `tesseract.js`.

## Global Constraints

- MVP source is `帽子(1).pdf`; cover and contact pages are excluded.
- Product pages use a fixed 4-column × 2-row layout.
- Names use `Baseball Cap {code}` and category is `Baseball Cap`.
- Default unit price is empty and must not overwrite an already-entered PI price.
- Re-importing an existing code updates that product instead of creating a duplicate.
- Unreadable, duplicate, or malformed codes must appear in preview as errors and must never be silently imported.
- Product edits never mutate saved or exported historical PI snapshots.
- Existing Basic Auth deployment protection remains unchanged.

---

### Task 1: Product catalog persistence and snapshot contract

**Files:**
- Modify: `src/db/schema.ts`
- Modify: `src/db/client.ts`
- Modify: `src/modules/products/schemas.ts`
- Modify: `src/modules/products/service.ts`
- Modify: `src/modules/documents/types.ts`
- Modify: `src/modules/documents/validation.ts`
- Test: `tests/integration/product-catalog.test.ts`
- Test: `tests/unit/document-validation.test.ts`

**Interfaces:**
- Produces: `CatalogProduct`, `upsertCatalogProducts(items)`, `deleteOrDeactivateProduct(id)`, and optional line field `productId?: string`.
- Consumes: existing `migrate()`, `sqlite`, `productInput`, and document snapshot validation.

- [ ] **Step 1: Write failing persistence tests**

```ts
it("upserts a catalog product by normalized code", () => {
  upsertCatalogProducts([{ code: " a-001 ", nameEn: "Baseball Cap A-001", category: "Baseball Cap", unit: "PCS", imageKey: "products/a-001.jpg", source: "帽子(1).pdf" }]);
  upsertCatalogProducts([{ code: "A-001", nameEn: "Baseball Cap A-001", category: "Baseball Cap", unit: "PCS", imageKey: "products/a-001-v2.jpg", source: "帽子(1).pdf" }]);
  expect(listProducts("A-001", true)).toHaveLength(1);
  expect((listProducts("A-001", true)[0] as any).image_key).toBe("products/a-001-v2.jpg");
});

it("accepts productId in a saved line snapshot", () => {
  expect(documentInput.parse(validDocument({ lines: [{ ...validLine, productId: "p-1" }] })).lines[0].productId).toBe("p-1");
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- tests/integration/product-catalog.test.ts tests/unit/document-validation.test.ts`

Expected: FAIL because catalog fields, upsert service, and `productId` do not exist.

- [ ] **Step 3: Add additive migration and service types**

Add nullable `category` and `source` columns through the existing `addColumn` helper. Extend the Drizzle schema with `category` and `source`. Extend `productInput` with optional normalized values and define:

```ts
export type CatalogProductInput = {
  code: string;
  nameEn: string;
  category: string;
  unit: string;
  imageKey: string;
  source: string;
};

export function upsertCatalogProducts(items: CatalogProductInput[]) {
  migrate();
  return sqlite.transaction((rows: CatalogProductInput[]) => rows.map((row) => {
    const code = row.code.trim().toUpperCase();
    const existing = sqlite.prepare("SELECT id FROM products WHERE code=?").get(code) as { id: string } | undefined;
    return saveProduct({ code, nameEn: row.nameEn, category: row.category, unit: row.unit, imageKey: row.imageKey, source: row.source, active: true }, existing?.id);
  }))(items);
}
```

Extend document-line validation and types with `productId: z.string().optional()` while retaining copied `productCode`, `description`, and `productImageKey` fields.

- [ ] **Step 4: Run focused and full tests**

Run: `npm test -- tests/integration/product-catalog.test.ts tests/unit/document-validation.test.ts`

Expected: PASS.

Run: `npm test`

Expected: all existing and new unit/integration tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/db src/modules/products src/modules/documents tests/integration/product-catalog.test.ts tests/unit/document-validation.test.ts
git commit -m "feat: add product catalog persistence"
```

### Task 2: Deterministic PDF page rendering and grid extraction

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json`
- Create: `src/modules/products/catalog/types.ts`
- Create: `src/modules/products/catalog/layout.ts`
- Create: `src/modules/products/catalog/pdf-renderer.ts`
- Create: `src/modules/products/catalog/image-cropper.ts`
- Test: `tests/unit/catalog-layout.test.ts`
- Fixture: `tests/fixtures/hat-catalog-page.jpg`

**Interfaces:**
- Produces: `renderPdfPages(pdf: Buffer): Promise<RenderedPage[]>` and `cropProductCells(page: RenderedPage): Promise<CroppedCell[]>`.
- `RenderedPage = { pageNumber: number; width: number; height: number; png: Buffer }`.
- `CroppedCell = { pageNumber: number; position: number; productImage: Buffer; codeRegion: Buffer }`.

- [ ] **Step 1: Add rendering dependencies**

Run: `npm install pdfjs-dist @napi-rs/canvas sharp tesseract.js`

Expected: package files update with zero install errors.

Run: `npm install -D @testing-library/react @testing-library/user-event jsdom`

Expected: component-test dependencies are added with zero install errors.

- [ ] **Step 2: Write failing layout tests**

```ts
it("returns eight ordered cells for a product page", () => {
  const cells = productGrid({ width: 1600, height: 900 });
  expect(cells).toHaveLength(8);
  expect(cells.map((cell) => cell.position)).toEqual([0,1,2,3,4,5,6,7]);
  expect(cells.every((cell) => cell.image.width > 250 && cell.code.height > 30)).toBe(true);
});
```

- [ ] **Step 3: Run layout test and verify RED**

Run: `npm test -- tests/unit/catalog-layout.test.ts`

Expected: FAIL because `productGrid` is missing.

- [ ] **Step 4: Implement renderer and fixed layout**

Use `pdfjs-dist/legacy/build/pdf.mjs` with `@napi-rs/canvas` to render at the PDF's native 1600×900 aspect ratio. Skip page 1 and the final contact page. In `layout.ts`, encode header/footer margins and calculate four equal columns and two rows; split each cell into a product-image region and lower code-label region. Use `sharp.extract()` for lossless crops.

- [ ] **Step 5: Verify extraction**

Run: `npm test -- tests/unit/catalog-layout.test.ts`

Expected: PASS with exactly eight ordered cells.

Run: `npm run typecheck`

Expected: exit 0.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/modules/products/catalog tests/unit/catalog-layout.test.ts tests/fixtures/hat-catalog-page.jpg
git commit -m "feat: extract product cells from catalog PDF"
```

### Task 3: OCR normalization and import preview

**Files:**
- Create: `src/modules/products/catalog/code-recognition.ts`
- Create: `src/modules/products/catalog/importer.ts`
- Test: `tests/unit/catalog-code-recognition.test.ts`
- Test: `tests/integration/catalog-import-preview.test.ts`

**Interfaces:**
- Produces: `normalizeCatalogCode(raw: string): string | null`.
- Produces: `previewCatalog(pdf: Buffer, sourceName: string): Promise<CatalogPreview>`.
- `CatalogPreviewItem = { pageNumber; position; code: string | null; proposedName: string | null; category: "Baseball Cap"; image: Buffer; status: "new"|"update"|"error"; error?: string }`.

- [ ] **Step 1: Write failing code tests**

```ts
expect(normalizeCatalogCode(" A—001 ")).toBe("A-001");
expect(normalizeCatalogCode("0 4 8")).toBe("048");
expect(normalizeCatalogCode("CONTACT US")).toBeNull();
```

Add an integration test whose mocked cropper returns two valid labels and one unreadable label; assert the preview returns `new`, `update`, and `error` without writing products.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- tests/unit/catalog-code-recognition.test.ts tests/integration/catalog-import-preview.test.ts`

Expected: FAIL because recognition and preview APIs are missing.

- [ ] **Step 3: Implement constrained OCR**

Run Tesseract only on each small code region with an uppercase-letter/digit/hyphen whitelist. Normalize Unicode dashes, remove internal spaces, accept `A-\d{3}` or `\d{3}`, and reject all other values. Detect duplicate normalized codes inside the same PDF and mark every duplicate occurrence as `error`.

- [ ] **Step 4: Implement preview without side effects**

Build names as `Baseball Cap ${code}` and query existing products once to classify valid rows as `new` or `update`. Do not write files or database rows during preview.

- [ ] **Step 5: Run focused tests**

Run: `npm test -- tests/unit/catalog-code-recognition.test.ts tests/integration/catalog-import-preview.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/products/catalog tests/unit/catalog-code-recognition.test.ts tests/integration/catalog-import-preview.test.ts
git commit -m "feat: preview OCR catalog imports"
```

### Task 4: Transactional import confirmation and image storage

**Files:**
- Create: `src/modules/products/catalog/commit-import.ts`
- Create: `src/app/settings/products/import/actions.ts`
- Test: `tests/integration/catalog-import-commit.test.ts`

**Interfaces:**
- Produces: `commitCatalogImport(preview, selectedIndexes, storage): Promise<{ created: number; updated: number }>`.
- Consumes: `CatalogPreview`, `upsertCatalogProducts`, and existing `PrivateStorage` interface.

- [ ] **Step 1: Write failing transaction tests**

Test that two valid selected items write two image keys and two product rows. Add a storage double that throws on the second write; assert no product rows remain and the first staged image is removed.

- [ ] **Step 2: Run test and verify RED**

Run: `npm test -- tests/integration/catalog-import-commit.test.ts`

Expected: FAIL because commit workflow is missing.

- [ ] **Step 3: Implement staged commit**

Write images first to `products/catalog/{normalized-code}-{content-hash}.jpg`, retain staged keys, then execute all database upserts in one SQLite transaction. On any failure, delete staged files and rethrow a Chinese user-facing error. Reject selection of any preview item whose status is `error`.

- [ ] **Step 4: Add server actions**

Add `previewCatalogAction(formData)` with PDF-only and 25 MB validation, and `commitCatalogAction(formData)` that consumes a server-held preview token rather than trusting client-supplied product metadata. Revalidate `/settings/products` after success.

- [ ] **Step 5: Verify tests**

Run: `npm test -- tests/integration/catalog-import-commit.test.ts tests/integration/storage.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/products/catalog/commit-import.ts src/app/settings/products/import/actions.ts tests/integration/catalog-import-commit.test.ts
git commit -m "feat: commit catalog imports transactionally"
```

### Task 5: Product management and import-review UI

**Files:**
- Create: `src/app/settings/products/page.tsx`
- Create: `src/app/settings/products/import/page.tsx`
- Create: `src/components/products/catalog-import-form.tsx`
- Create: `src/components/products/catalog-preview.tsx`
- Modify: `src/app/settings/page.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/e2e/product-catalog-admin.spec.ts`

**Interfaces:**
- Consumes: product list/search service and catalog preview/commit server actions.
- Produces: `/settings/products` and `/settings/products/import` workflows.

- [ ] **Step 1: Write failing admin E2E test**

```ts
test("previews and imports the hat catalog", async ({ page }) => {
  await page.goto("/settings/products/import");
  await page.getByLabel("产品目录 PDF").setInputFiles("tests/fixtures/hat-catalog-sample.pdf");
  await page.getByRole("button", { name: "生成导入预览" }).click();
  await expect(page.getByText("Baseball Cap A-001")).toBeVisible();
  await expect(page.getByText("需要确认")).toBeVisible();
  await page.getByRole("button", { name: "导入有效产品" }).click();
  await expect(page).toHaveURL("/settings/products");
  await expect(page.getByText("A-001")).toBeVisible();
});
```

- [ ] **Step 2: Run E2E test and verify RED**

Run: `npx playwright test tests/e2e/product-catalog-admin.spec.ts`

Expected: FAIL with missing route.

- [ ] **Step 3: Build focused management pages**

Move the existing product form/list out of the general settings page. Add code/name search, category/status filters, thumbnail, active toggle, edit link, and import link. The preview table shows image, page/position, recognized code, proposed name, and `新增`/`更新`/`需要确认`; error rows cannot be selected.

- [ ] **Step 4: Verify admin workflow**

Run: `npx playwright test tests/e2e/product-catalog-admin.spec.ts`

Expected: PASS.

Run: `npm run lint && npm run typecheck`

Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/app/settings src/components/products src/app/globals.css tests/e2e/product-catalog-admin.spec.ts tests/fixtures/hat-catalog-sample.pdf
git commit -m "feat: add product catalog management UI"
```

### Task 6: Searchable PI product picker and editable snapshots

**Files:**
- Create: `src/components/document/product-picker.tsx`
- Create: `src/components/document/document-line-editor.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/modules/documents/types.ts`
- Modify: `src/modules/documents/validation.ts`
- Test: `tests/unit/product-picker.test.tsx`
- Test: `tests/e2e/pi-product-picker.spec.ts`

**Interfaces:**
- `ProductPicker({ products, onSelect })` returns a searchable dialog/list.
- `onSelect(product)` adds a line snapshot containing `productId`, `productCode`, generated description, `unit`, and `productImageKey`.

- [ ] **Step 1: Write failing picker tests**

Create the test with `// @vitest-environment jsdom`. Test with Testing Library that searching `A-001` filters results, selecting it copies code/name/image, an existing line price remains unchanged when switching to a no-price catalog product, and editing the line description does not mutate the product object.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm test -- tests/unit/product-picker.test.tsx`

Expected: FAIL because picker and line editor do not exist.

- [ ] **Step 3: Implement picker and editable line component**

Extract product selection and line editing from the current monolithic editor. Search case-insensitively over `code` and `name_en`. Display thumbnail, code, and name. On selection, copy snapshot values; only apply `reference_price_minor` when it is non-null and the line price is currently blank.

- [ ] **Step 4: Write and run PI E2E test**

```ts
test("selects a catalog product and preserves manual edits", async ({ page }) => {
  await page.goto("/documents/new");
  await page.getByRole("button", { name: "选择产品" }).click();
  await page.getByPlaceholder("搜索产品代码或名称").fill("A-001");
  await page.getByRole("button", { name: /A-001 Baseball Cap A-001/ }).click();
  await expect(page.getByDisplayValue("Baseball Cap A-001")).toBeVisible();
  await page.getByLabel("产品名称 1").fill("Custom embroidered cap");
  await expect(page.getByText("Custom embroidered cap")).toBeVisible();
});
```

Run: `npx playwright test tests/e2e/pi-product-picker.spec.ts`

Expected: PASS.

- [ ] **Step 5: Run complete verification**

Run: `npm test && npm run lint && npm run typecheck && npm run build && npm run test:e2e`

Expected: all commands exit 0 and all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/components/document src/modules/documents tests/unit/product-picker.test.tsx tests/e2e/pi-product-picker.spec.ts
git commit -m "feat: add searchable PI product picker"
```

### Task 7: Import the real catalog and deploy safely

**Files:**
- Create: `docs/acceptance/product-catalog-import.md`
- Modify: `README.md`
- Modify: `deploy/docker-compose.yml` only if OCR worker memory needs an explicit limit adjustment

**Interfaces:**
- Consumes: completed catalog import UI and existing isolated Docker deployment.
- Produces: imported production product library and verified public workflow.

- [ ] **Step 1: Back up production data**

Run the existing backup script against `/opt/quotation-pi/deploy/data` and verify the archive exists before deployment.

- [ ] **Step 2: Build the production image locally**

Run: `docker build -t quotation-pi:catalog .`

Expected: exit 0.

- [ ] **Step 3: Deploy only `quotation-pi-app`**

Upload the release into `/opt/quotation-pi`, run `docker compose -f deploy/docker-compose.yml up -d --build app`, and do not restart or edit unrelated Directus/Postgres services.

- [ ] **Step 4: Import the confirmed PDF through the protected UI**

Generate preview, visually spot-check at least `A-001`, `A-004`, `043`, `048`, and the last valid catalog code, resolve any OCR errors, then confirm import.

- [ ] **Step 5: Verify production**

Run:

```bash
curl -fsS http://127.0.0.1:3010/health
docker ps --filter name=quotation-pi-app --format '{{.Names}}|{{.Status}}'
```

Expected: `{"status":"ok"}` and container status `healthy`.

From outside the server, verify unauthenticated access returns 401 and authenticated access returns 200. Create a disposable PI using `A-001`, confirm code/name/image auto-fill, export it, then delete only that disposable PI if the UI supports deletion; otherwise label it clearly as an acceptance record.

- [ ] **Step 6: Document acceptance and commit**

Record imported/updated/error counts, sampled code-image matches, test outputs, backup path, deployment time, and rollback command in `docs/acceptance/product-catalog-import.md`.

```bash
git add README.md docs/acceptance/product-catalog-import.md deploy/docker-compose.yml
git commit -m "docs: record product catalog deployment acceptance"
```
