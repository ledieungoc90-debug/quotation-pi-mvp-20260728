# PI Color and Product Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a structured, catalog-backed color specification to PI product lines, improve long-name layouts, and remove three obsolete Feishu order views.

**Architecture:** Extend the existing product-source mapping and document-line snapshot with an optional `color` value and catalog-derived `colorOptions`. Keep color selection inside the product-line editor, render it as a separate specification in previews/exports, and sync it to the existing text field in Feishu product details. View deletion remains an explicit CLI operation after ID verification.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest, Testing Library, `lark-cli base`.

## Global Constraints

- Preserve old PI snapshots that do not contain `color`.
- Catalog colors support `、`, `，`, `,`, `/`, and line-break separators.
- A single catalog color is selected automatically; multiple colors require user selection.
- Custom color text remains allowed.
- Do not encode color into SKU or product name.
- Delete only views whose name and ID both match the approved list.
- Narrow-screen product lines use the existing responsive breakpoint.

---

### Task 1: Color Option Data Model

**Files:**
- Modify: `src/components/document/product-picker-model.ts`
- Modify: `src/modules/documents/types.ts`
- Modify: `src/modules/products/feishu-catalog.ts`
- Modify: `src/modules/product-sources/registry.ts`
- Test: `tests/unit/product-selection.test.ts`
- Test: `tests/unit/feishu-product-mapping.test.ts`

**Interfaces:**
- Consumes: Feishu catalog color text already read by `mapFeishuProductRecord`.
- Produces: `ProductOption.colorOptions?: string[]`, `EditableLine.color?: string`, `DocumentLine.color?: string`, and `parseColorOptions(value: string): string[]`.

- [ ] **Step 1: Write failing color parsing and line-creation tests**

```ts
expect(parseColorOptions("灰色、蓝色 / Red\nGreen")).toEqual([
  "灰色", "蓝色", "Red", "Green",
]);
expect(createLineFromProduct({
  id: "p1", code: "C01", name_en: "Car towel", unit: "PCS",
  colorOptions: ["Blue"],
})).toMatchObject({ color: "Blue", colorOptions: ["Blue"] });
expect(createLineFromProduct({
  id: "p2", code: "C02", name_en: "Towel", unit: "PCS",
  colorOptions: ["Blue", "Gray"],
})).toMatchObject({ color: "", colorOptions: ["Blue", "Gray"] });
```

- [ ] **Step 2: Run tests and confirm RED**

Run: `npm.cmd test -- tests/unit/product-selection.test.ts tests/unit/feishu-product-mapping.test.ts`

Expected: FAIL because `parseColorOptions` and `colorOptions` do not exist.

- [ ] **Step 3: Implement color parsing and optional snapshot fields**

```ts
export function parseColorOptions(value = "") {
  return [...new Set(
    value.split(/[、，,\/\r\n]+/).map((item) => item.trim()).filter(Boolean),
  )];
}

export type ProductOption = {
  // existing fields
  colorOptions?: string[];
};

export type EditableLine = {
  // existing fields
  color?: string;
  colorOptions?: string[];
};
```

In `createLineFromProduct`, copy `colorOptions` and set `color` only when the array length is exactly one. Add `color?: string` to `DocumentLine`. Map the Feishu catalog color field through `parseColorOptions` in both Feishu and local product-source adapters.

- [ ] **Step 4: Run tests and confirm GREEN**

Run: `npm.cmd test -- tests/unit/product-selection.test.ts tests/unit/feishu-product-mapping.test.ts tests/unit/product-source-registry.test.ts`

Expected: all selected tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/document/product-picker-model.ts src/modules/documents/types.ts src/modules/products/feishu-catalog.ts src/modules/product-sources/registry.ts tests/unit/product-selection.test.ts tests/unit/feishu-product-mapping.test.ts
git commit -m "feat: add catalog-backed PI colors"
```

### Task 2: Product-Line Color Editor and Responsive Layout

**Files:**
- Modify: `src/components/document/document-line-editor.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/unit/document-workspace.test.tsx`

**Interfaces:**
- Consumes: `EditableLine.color` and `EditableLine.colorOptions` from Task 1.
- Produces: accessible `颜色` input with a datalist of catalog candidates and a two-row product-name control.

- [ ] **Step 1: Write the failing component test**

```tsx
render(<DocumentEditor
  products={[]}
  settings={{}}
  companyBundles={[company]}
  customers={[]}
  initial={{ lines: [{
    productCode: "C01",
    description: "A deliberately long product name",
    color: "Blue",
    colorOptions: ["Blue", "Gray"],
    quantity: 1,
    unit: "PCS",
    unitPriceMinor: 100,
  }] }}
/>);
expect(screen.getByLabelText("颜色")).toHaveProperty("value", "Blue");
expect(screen.getByLabelText("产品名称").tagName).toBe("TEXTAREA");
expect(screen.getByText("Gray", { selector: "option" })).toBeTruthy();
```

- [ ] **Step 2: Run the test and confirm RED**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx`

Expected: FAIL because no color editor exists and product name is an input.

- [ ] **Step 3: Implement the editor controls**

Use a two-row `<textarea rows={2}>` for the product name. Render color as an `<input list={...}>` so users can select catalog values or type custom text:

```tsx
<label className="line-name">
  产品名称
  <textarea rows={2} aria-label={`产品名称${suffix}`} value={line.description}
    onChange={(event) => onChange({ ...line, description: event.target.value })} />
</label>
<label className="line-color">
  颜色
  <input list={`line-colors-${index}`} aria-label={`颜色${suffix}`}
    value={line.color ?? ""}
    onChange={(event) => onChange({ ...line, color: event.target.value })} />
  <datalist id={`line-colors-${index}`}>
    {(line.colorOptions ?? []).map((color) => <option key={color} value={color} />)}
  </datalist>
</label>
```

Preserve `color` and `colorOptions` when initializing editor lines. Include `color` in the document payload but omit UI-only `colorOptions`.

- [ ] **Step 4: Implement the desktop and mobile grid**

```css
.line-edit {
  grid-template-columns: 72px minmax(105px,.75fr) minmax(220px,1.7fr)
    minmax(110px,.8fr) 72px 90px 92px;
  align-items: start;
}
.line-name textarea { min-height: 68px; resize: vertical; }
@media (max-width: 800px) {
  .line-edit { grid-template-columns: 72px minmax(0,1fr); }
  .line-name, .line-color { grid-column: 1 / -1; }
}
```

- [ ] **Step 5: Run tests and confirm GREEN**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx tests/unit/document-local-draft.test.tsx`

Expected: both test files PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/document/document-line-editor.tsx src/components/document/document-editor.tsx src/app/globals.css tests/unit/document-workspace.test.tsx
git commit -m "feat: improve PI product specification layout"
```

### Task 3: Picker and PI Preview Long-Name Layout

**Files:**
- Modify: `src/components/document/product-picker.tsx`
- Modify: `src/components/document/document-preview.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/unit/product-source-picker.test.tsx`
- Test: `tests/unit/document-workspace.test.tsx`

**Interfaces:**
- Consumes: selected line `description` and `color`.
- Produces: two-line picker names and preview description with optional `Color: <value>`.

- [ ] **Step 1: Write failing rendering tests**

```tsx
expect(screen.getByText("Very long catalog product name").closest("small"))
  .toHaveClass("product-result-name");
expect(screen.getByText("Color: Blue")).toBeTruthy();
expect(screen.queryByText("Color:")).toBeNull(); // separate no-color fixture
```

- [ ] **Step 2: Run tests and confirm RED**

Run: `npm.cmd test -- tests/unit/product-source-picker.test.tsx tests/unit/document-workspace.test.tsx`

Expected: FAIL because the class and color preview do not exist.

- [ ] **Step 3: Implement preview and picker markup**

```tsx
<small className="product-result-name" title={product.name_en}>
  {product.name_en}
</small>
```

Below the preview product description:

```tsx
{line.color ? <small className="preview-product-color">
  Color: {line.color}
</small> : null}
```

- [ ] **Step 4: Add two-line clamping and preview wrapping**

```css
.product-result-name {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.preview-product-color { display: block; margin-top: 4px; }
.document-sheet td { overflow-wrap: anywhere; }
```

- [ ] **Step 5: Run tests and commit**

Run: `npm.cmd test -- tests/unit/product-source-picker.test.tsx tests/unit/document-workspace.test.tsx`

Expected: PASS.

```bash
git add src/components/document/product-picker.tsx src/components/document/document-preview.tsx src/app/globals.css tests/unit/product-source-picker.test.tsx tests/unit/document-workspace.test.tsx
git commit -m "feat: wrap long PI product names"
```

### Task 4: Export and Feishu Color Sync

**Files:**
- Modify: `src/modules/documents/export/excel.ts`
- Modify: `src/modules/documents/export/pdf.tsx`
- Modify: `src/modules/orders/sync.ts`
- Test: `tests/unit/export.test.ts`
- Test: `tests/unit/feishu-order-sync.test.ts`

**Interfaces:**
- Consumes: `DocumentLine.color`.
- Produces: color line in Excel/PDF descriptions and Feishu product-detail `颜色`.

- [ ] **Step 1: Write failing export and sync tests**

```ts
expect(createRecord).toHaveBeenCalledWith("tbl-lines",
  expect.objectContaining({ 颜色: "Blue" }));
```

Add a color-bearing snapshot to the export test, parse the generated Excel/PDF text using the existing helpers, and assert it contains `Color: Blue`.

- [ ] **Step 2: Run tests and confirm RED**

Run: `npm.cmd test -- tests/unit/export.test.ts tests/unit/feishu-order-sync.test.ts`

Expected: FAIL because color is not rendered or synced.

- [ ] **Step 3: Implement a shared display description**

In each renderer, build:

```ts
const description = [
  line.description,
  line.color ? `Color: ${line.color}` : "",
].filter(Boolean).join("\n");
```

In `syncDocumentToFeishu`, include `颜色: line.color` in the product-detail fields; `compactFields` removes it when empty.

- [ ] **Step 4: Run tests and commit**

Run: `npm.cmd test -- tests/unit/export.test.ts tests/unit/feishu-order-sync.test.ts`

Expected: PASS.

```bash
git add src/modules/documents/export/excel.ts src/modules/documents/export/pdf.tsx src/modules/orders/sync.ts tests/unit/export.test.ts tests/unit/feishu-order-sync.test.ts
git commit -m "feat: export and sync PI colors"
```

### Task 5: Remove Obsolete Feishu Views

**Files:**
- No application files.
- External target: Feishu Base order table.

**Interfaces:**
- Consumes: approved view name/ID pairs from the design.
- Produces: order table with only the retained operational views plus any unrelated views.

- [ ] **Step 1: Read the delete command contract**

Run: `lark-cli.cmd base +view-delete --help`

Expected: help output identifies required Base token, table ID, view ID, and confirmation flag.

- [ ] **Step 2: Re-list and verify exact targets**

Run:

```powershell
lark-cli.cmd base +view-list --base-token $baseToken --table-id $orderTableId --as user --format json
```

Expected exact pairs:

- `异常订单` / `vewV3sAnpi`
- `全部订单` / `vewJKIlpeJ`
- `销售录入` / `vewJ6ChZ0E`

Stop without deleting if any name or ID differs.

- [ ] **Step 3: Delete only the three verified views**

```powershell
lark-cli.cmd base +view-delete --base-token $baseToken --table-id $orderTableId --view-id vewV3sAnpi --as user --yes
lark-cli.cmd base +view-delete --base-token $baseToken --table-id $orderTableId --view-id vewJKIlpeJ --as user --yes
lark-cli.cmd base +view-delete --base-token $baseToken --table-id $orderTableId --view-id vewJ6ChZ0E --as user --yes
```

- [ ] **Step 4: Verify retained views**

Run the view-list command again.

Expected: the three targets are absent; `订单首页｜产品与PI` and `Grid View` remain.

### Task 6: Full Verification, Real Feishu Test, and Deployment

**Files:**
- Modify: `docs/acceptance/product-catalog-import.md`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: verified release, real color-bearing Feishu PI, healthy deployment, and acceptance evidence.

- [ ] **Step 1: Run the full verification suite**

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
git diff --check
```

Expected: all commands exit 0.

- [ ] **Step 2: Create a production data backup**

Create a timestamped non-empty archive of `/opt/quotation-pi/deploy/data` under `/opt/quotation-pi/backups` and record its path and size.

- [ ] **Step 3: Deploy the verified commit**

Create a `git archive`, compare local and remote SHA-256 values, extract it into `/opt/quotation-pi`, preserve `deploy/.env` and `deploy/data`, then rebuild only:

```bash
docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app
```

- [ ] **Step 4: Verify production health**

```bash
docker inspect -f '{{.State.Health.Status}}' quotation-pi-app
curl -fsS http://127.0.0.1:3010/health
```

Expected: `healthy` and `{"status":"ok"}`.

- [ ] **Step 5: Generate and read back a real color PI**

Use a known catalog SKU such as `C01-500-40X40`, select a color, generate the PI, then read back:

- order main PI number and catalog link;
- product-detail SKU, product name, color, quantity, price, and catalog link;
- homepage product image and two-line name behavior.

- [ ] **Step 6: Record evidence and commit**

Append the commit, test counts, backup path, deployment health, removed view names, and Feishu test PI number to `docs/acceptance/product-catalog-import.md`.

```bash
git add docs/acceptance/product-catalog-import.md
git commit -m "docs: record PI color deployment"
git push
```
