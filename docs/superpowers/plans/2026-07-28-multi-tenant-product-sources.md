# Multi-Tenant Product Sources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add tenant-isolated product sources, company-level defaults, and a manual product-source selector while preserving product and source snapshots in documents.

**Architecture:** Introduce SQLite-backed tenant and product-source registries, then resolve all product access through a server-side registry that enforces tenant ownership. The document editor receives only allowed source descriptors and loads products through a source-scoped server endpoint; selected product rows retain immutable source snapshots.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, SQLite/better-sqlite3, Zod, Vitest, Playwright, existing Feishu Base client.

## Global Constraints

- Tenant is the highest data-isolation boundary; server-side checks are mandatory.
- First release supports `FEISHU_BASE` and `LOCAL` product sources only.
- App Secret remains in server environment variables; SQLite stores only `secretRef`.
- A failed source must never silently fall back to or merge with another source.
- Existing documents and products must remain readable after an idempotent migration.
- Existing selected lines remain unchanged when the user switches sources.
- No tenant self-registration, billing, cross-tenant sharing, or UI secret editing.

---

### Task 1: Tenant and Product-Source Persistence

**Files:**
- Modify: `src/db/schema.ts`
- Modify: `src/db/client.ts`
- Create: `src/modules/product-sources/types.ts`
- Create: `src/modules/product-sources/repository.ts`
- Test: `tests/integration/product-source-repository.test.ts`

**Interfaces:**
- Produces: `ProductSource`, `TenantContext`, `listProductSources(tenantId)`, `getProductSource(tenantId, sourceId)`, `getDefaultProductSource(tenantId, companyId)`.
- Consumes: existing `company_profiles`, `documents`, and SQLite migration helpers.

- [ ] **Step 1: Write the failing repository and isolation tests**

```ts
it("returns only product sources owned by the requested tenant", () => {
  seedTenant("tenant-a");
  seedTenant("tenant-b");
  saveProductSource(source("source-a", "tenant-a"));
  saveProductSource(source("source-b", "tenant-b"));
  expect(listProductSources("tenant-a").map((item) => item.id)).toEqual(["source-a"]);
});

it("rejects a source id owned by another tenant", () => {
  saveProductSource(source("source-b", "tenant-b"));
  expect(() => getProductSource("tenant-a", "source-b")).toThrow("Product source not available");
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npm.cmd test -- tests/integration/product-source-repository.test.ts`  
Expected: FAIL because the repository and tables do not exist.

- [ ] **Step 3: Add focused schema types**

```ts
export type ProductSourceType = "FEISHU_BASE" | "LOCAL";
export type ProductSource = {
  id: string;
  tenantId: string;
  name: string;
  type: ProductSourceType;
  enabled: boolean;
  config: Record<string, string>;
  secretRef?: string;
};
export type TenantContext = { tenantId: string };
```

- [ ] **Step 4: Add idempotent SQLite tables and columns**

Add `tenants`, `product_sources`, `tenant_id` and `default_product_source_id` to company profiles, and `tenant_id`, `product_source_id`, `product_source_name` to documents. Use `addColumn` for existing tables and unique indexes on `(tenant_id, name)`.

- [ ] **Step 5: Implement repository ownership checks**

`getProductSource(tenantId, sourceId)` must query with both IDs:

```sql
SELECT * FROM product_sources
WHERE id = ? AND tenant_id = ? AND enabled = 1
```

Throw `Product source not available` when no row matches.

- [ ] **Step 6: Run tests and commit**

Run: `npm.cmd test -- tests/integration/product-source-repository.test.ts`  
Expected: PASS.

```bash
git add src/db src/modules/product-sources tests/integration/product-source-repository.test.ts
git commit -m "feat: add tenant product source registry"
```

---

### Task 2: Idempotent Default-Tenant Migration

**Files:**
- Create: `src/modules/product-sources/bootstrap.ts`
- Modify: `scripts/bootstrap-workspace.ts`
- Test: `tests/integration/product-source-bootstrap.test.ts`

**Interfaces:**
- Consumes: repository functions from Task 1.
- Produces: `bootstrapDefaultProductSources()` returning `{ tenantId, feishuSourceId, localSourceId }`.

- [ ] **Step 1: Write migration idempotency tests**

```ts
it("creates one default tenant and two sources on repeated runs", () => {
  bootstrapDefaultProductSources();
  bootstrapDefaultProductSources();
  expect(count("tenants")).toBe(1);
  expect(count("product_sources")).toBe(2);
  expect(sourceNames()).toEqual([
    "保定美林｜汽车毛巾产品目录",
    "本地产品库",
  ]);
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd test -- tests/integration/product-source-bootstrap.test.ts`  
Expected: FAIL because bootstrap is missing.

- [ ] **Step 3: Implement deterministic bootstrap records**

Use stable IDs:

```ts
const DEFAULT_TENANT_ID = "tenant-baoding-meilin";
const FEISHU_SOURCE_ID = "source-baoding-car-towels";
const LOCAL_SOURCE_ID = "source-local-products";
```

Store Feishu non-secret config keys:

```ts
{
  baseAppTokenEnv: "FEISHU_BASE_APP_TOKEN",
  tableIdEnv: "FEISHU_PRODUCT_TABLE_ID"
}
```

Store `secretRef: "FEISHU_APP_SECRET"`; never read or persist its value.

- [ ] **Step 4: Migrate existing data**

Set missing `tenant_id` values on company profiles and documents to `tenant-baoding-meilin`. Set existing companies’ default source to `source-baoding-car-towels`. Do not overwrite non-null tenant or source values.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/integration/product-source-bootstrap.test.ts tests/integration/workspace-bootstrap-entry.test.ts`  
Expected: PASS.

```bash
git add src/modules/product-sources/bootstrap.ts scripts/bootstrap-workspace.ts tests/integration/product-source-bootstrap.test.ts
git commit -m "feat: bootstrap default tenant product sources"
```

---

### Task 3: Tenant-Safe Product Source Adapters

**Files:**
- Create: `src/modules/product-sources/adapters.ts`
- Create: `src/modules/product-sources/registry.ts`
- Modify: `src/modules/products/connected-service.ts`
- Test: `tests/unit/product-source-registry.test.ts`

**Interfaces:**
- Produces:

```ts
interface ProductSourceAdapter {
  listProducts(query?: string): Promise<ProductOption[]>;
  getProduct(recordId: string): Promise<ProductOption | null>;
}

function createProductSourceAdapter(
  tenantId: string,
  sourceId: string,
): ProductSourceAdapter;
```

- Consumes: Feishu mapper/client, local `listProducts`, repository ownership checks.

- [ ] **Step 1: Write failing adapter tests**

```ts
it("creates the Feishu adapter only after tenant ownership validation", async () => {
  const adapter = createProductSourceAdapter("tenant-a", "source-feishu");
  expect((await adapter.listProducts("C01"))[0]?.code).toContain("C01");
});

it("does not fall back when the chosen Feishu source fails", async () => {
  await expect(createProductSourceAdapter("tenant-a", "source-feishu").listProducts())
    .rejects.toThrow("Product source unavailable");
  expect(localList).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd test -- tests/unit/product-source-registry.test.ts`  
Expected: FAIL because registry is missing.

- [ ] **Step 3: Implement `FEISHU_BASE` and `LOCAL` adapters**

The Feishu adapter reads its App Token and Table ID from the named environment variables in source config. The local adapter calls SQLite product services. Normalize both to the existing `ProductOption` shape plus:

```ts
{
  sourceId: string;
  sourceRecordId: string;
  sourceName: string;
}
```

- [ ] **Step 4: Remove silent fallback from source-scoped access**

Keep the legacy fallback only for old documents/pages that have no source context. New source-scoped calls must return an explicit error.

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/unit/product-source-registry.test.ts tests/unit/connected-products.test.ts`  
Expected: PASS.

```bash
git add src/modules/product-sources src/modules/products/connected-service.ts tests/unit/product-source-registry.test.ts
git commit -m "feat: resolve tenant-safe product source adapters"
```

---

### Task 4: Product Source API and Manual Selector

**Files:**
- Create: `src/app/api/product-sources/[sourceId]/products/route.ts`
- Modify: `src/components/document/product-picker.tsx`
- Modify: `src/components/document/product-picker-model.ts`
- Modify: `src/components/document/product-section.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Test: `tests/unit/product-source-picker.test.tsx`

**Interfaces:**
- API request: `GET /api/product-sources/:sourceId/products?q=term`
- API response:

```ts
type ProductSourceProductsResponse =
  | { ok: true; products: ProductOption[] }
  | { ok: false; error: string };
```

- Picker props:

```ts
{
  sources: Array<{ id: string; name: string }>;
  selectedSourceId: string;
  onSourceChange(sourceId: string): void;
}
```

- [ ] **Step 1: Write failing UI behavior tests**

```tsx
it("switches source without changing already selected lines", async () => {
  render(<ProductPickerHarness />);
  await user.selectOptions(screen.getByLabelText("产品信息来源"), "source-local");
  expect(screen.getByText("已选：C01-500-40X40")).toBeVisible();
  expect(fetchProducts).toHaveBeenLastCalledWith("source-local", "");
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd test -- tests/unit/product-source-picker.test.tsx`  
Expected: FAIL because selector props and API do not exist.

- [ ] **Step 3: Implement server route tenant validation**

Resolve the current tenant on the server, then call:

```ts
const adapter = createProductSourceAdapter(context.tenantId, sourceId);
const products = await adapter.listProducts(query);
```

Return status `404` for unavailable/cross-tenant source and `502` for source connection failures. Never return internal token values.

- [ ] **Step 4: Add the manual source selector**

Place a labelled `<select aria-label="产品信息来源">` above search. On change:

```ts
setQuery("");
setLoadError("");
onSourceChange(event.target.value);
```

Fetch only the selected source. Show `产品库连接失败，请切换产品信息来源` when loading fails.

- [ ] **Step 5: Preserve selected lines**

Keep selected lines in `DocumentEditor`; source change only replaces picker results. Do not filter or remap `lines`.

- [ ] **Step 6: Run tests and commit**

Run: `npm.cmd test -- tests/unit/product-source-picker.test.tsx tests/unit/product-selection.test.ts`  
Expected: PASS.

```bash
git add src/app/api/product-sources src/components/document tests/unit/product-source-picker.test.tsx
git commit -m "feat: add manual product source selector"
```

---

### Task 5: Company Defaults and Immutable Document Snapshots

**Files:**
- Modify: `src/modules/settings/company-service.ts`
- Modify: `src/modules/documents/types.ts`
- Modify: `src/modules/documents/service.ts`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/components/document/product-picker-model.ts`
- Test: `tests/unit/product-source-defaults.test.ts`
- Test: `tests/integration/document-product-source-snapshot.test.ts`

**Interfaces:**
- Produces:

```ts
function resolveInitialProductSource(input: {
  tenantDefaultSourceId?: string;
  companyDefaultSourceId?: string;
  enabledSourceIds: string[];
}): string;
```

- Document snapshot additions:

```ts
productSourceId?: string;
productSourceName?: string;
```

- Document line additions:

```ts
sourceId?: string;
sourceRecordId?: string;
sourceName?: string;
```

- [ ] **Step 1: Write failing precedence and snapshot tests**

```ts
expect(resolveInitialProductSource({
  companyDefaultSourceId: "company-source",
  tenantDefaultSourceId: "tenant-source",
  enabledSourceIds: ["company-source", "tenant-source"],
})).toBe("company-source");

expect(saved.snapshot.lines[0]).toMatchObject({
  sourceId: "source-feishu",
  sourceRecordId: "rec-c01",
  sourceName: "保定美林｜汽车毛巾产品目录",
});
```

- [ ] **Step 2: Verify RED**

Run: `npm.cmd test -- tests/unit/product-source-defaults.test.ts tests/integration/document-product-source-snapshot.test.ts`  
Expected: FAIL because precedence and snapshot fields are missing.

- [ ] **Step 3: Implement default precedence**

Choose the first enabled candidate in order: company default, tenant default, first enabled source. Return an empty string only when no sources are enabled.

- [ ] **Step 4: Add safe company-switch behavior**

When no lines exist, switching company may select the new company default. When lines exist, keep the current source and show:

`该公司默认使用“{sourceName}”，当前单据已有产品，未自动切换。`

- [ ] **Step 5: Persist immutable source snapshots**

Copy source metadata into each selected line and document snapshot at selection/save time. History and export code must read snapshots only.

- [ ] **Step 6: Run tests and commit**

Run: `npm.cmd test -- tests/unit/product-source-defaults.test.ts tests/integration/document-product-source-snapshot.test.ts`  
Expected: PASS.

```bash
git add src/modules/settings src/modules/documents src/components/document tests
git commit -m "feat: persist company defaults and source snapshots"
```

---

### Task 6: End-to-End Isolation, Migration, and Deployment

**Files:**
- Create: `tests/e2e/product-source-selection.spec.ts`
- Modify: `docs/runbooks/internal-deployment.md`
- Modify: `docs/acceptance/product-catalog-import.md`

**Interfaces:**
- Consumes all prior tasks.
- Produces verified production behavior and documented rollback.

- [ ] **Step 1: Add Playwright acceptance coverage**

Cover:

```ts
test("selects a source, searches products, and preserves selected rows", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "从产品库选择" }).click();
  await page.getByLabel("产品信息来源").selectOption("source-baoding-car-towels");
  await page.getByPlaceholder("搜索产品代码或名称").fill("C01-500-40X40");
  await page.getByRole("button", { name: /C01-500-40X40/ }).click();
  await page.getByRole("button", { name: "从产品库选择" }).click();
  await page.getByLabel("产品信息来源").selectOption("source-local-products");
  await expect(page.getByRole("textbox", { name: "产品代码" }))
    .toHaveValue("C01-500-40X40");
});
```

- [ ] **Step 2: Run complete verification**

Run:

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```

Expected: all commands exit `0`; no test failures.

- [ ] **Step 3: Run local browser acceptance**

Verify:

- default source is `保定美林｜汽车毛巾产品目录`;
- manual switch to `本地产品库` works;
- selected rows survive a switch;
- source failure displays an error and does not show local results;
- `/orders` and Feishu PI workflow still work.

- [ ] **Step 4: Back up production**

Create a timestamped archive of `/opt/quotation-pi/deploy/data` and record its path and size. Verify the current container is healthy before replacement.

- [ ] **Step 5: Deploy only the application**

Upload a source archive excluding `.env.local`, `.next`, `node_modules`, and `data`. Preserve `deploy/.env` and rebuild only:

```bash
docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app
```

- [ ] **Step 6: Verify production and rollback readiness**

Confirm:

- `quotation-pi-app` is healthy;
- `/health`, `/orders`, and product source API respond;
- existing product/document/company counts are unchanged;
- both product sources are registered exactly once;
- external access protection still returns `401`;
- rollback archive is non-empty.

- [ ] **Step 7: Commit deployment records**

```bash
git add tests/e2e/product-source-selection.spec.ts docs/runbooks/internal-deployment.md docs/acceptance/product-catalog-import.md
git commit -m "test: verify multi-tenant product source workflow"
```
