# Editable Document Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every business field in the right-side PI/quotation preview directly editable while keeping calculated amounts read-only and using the same saved snapshot for the left form, drafts, and exports.

**Architecture:** `DocumentEditor` remains the single source of truth and passes focused update callbacks into `DocumentPreview`; the preview renders controlled inline inputs without maintaining a second override state. A small document-image service and server action handle PNG/JPEG snapshot uploads, while a focused image editor handles catalog replacement, upload, and removal for one document line.

**Tech Stack:** Next.js 16 Server Actions, React 19, TypeScript 6, private filesystem storage, Vitest, Testing Library, Playwright.

## Global Constraints

- Right-side edits must immediately update the existing seller, buyer, line, fee, term, bank, and date state used by the left form.
- Do not add `previewOverrides`, HTML rich text, or a second saved preview model.
- Line amount, subtotal, and final total remain calculated and never render editable controls.
- Freight, other fees, and discount remain editable inputs that participate in automatic totals.
- Catalog image replacement changes only `productImageKey` for the current document line.
- Uploaded images must be PNG or JPEG, no larger than 5MB, and stored under `products/document-lines/`.
- Refresh recovery, server save, Excel/PDF export, responsive layout, and current company/product preset behavior must remain intact.

---

### Task 1: Controlled inline party, date, and term editing

**Files:**
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/components/document/document-preview.tsx`
- Modify: `src/app/globals.css`
- Modify: `tests/unit/document-workspace.test.tsx`

**Interfaces:**
- `DocumentPreview` consumes `onSellerChange`, `onBuyerChange`, `onDateChange`, `onValidUntilChange`, `onTradeChange`, `onPaymentNoteChange`, `onDeliveryChange`, `onNotesChange`, and `onBankChange` callbacks.
- `DocumentEditor` produces controlled `date` state initialized from `initial?.date` or today's ISO date and includes it in local drafts and saved payloads.

- [ ] **Step 1: Write failing tests for preview-to-form synchronization**

Add tests using stable preview labels:

```tsx
it("syncs right-side party and term edits back to the left form", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);

  fireEvent.change(screen.getByLabelText("预览客户公司"), {
    target: { value: "Preview Buyer" },
  });
  expect(screen.getByLabelText("客户公司")).toHaveProperty("value", "Preview Buyer");

  fireEvent.change(screen.getByLabelText("预览付款说明"), {
    target: { value: "100% before shipment" },
  });
  expect(screen.getByLabelText("付款说明")).toHaveProperty(
    "value",
    "100% before shipment",
  );
});

it("edits the document date from the preview and keeps totals as text", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);
  fireEvent.change(screen.getByLabelText("预览单据日期"), {
    target: { value: "2026-07-20" },
  });
  expect(screen.getByLabelText("预览单据日期")).toHaveProperty(
    "value",
    "2026-07-20",
  );
  expect(screen.queryByLabelText("编辑最终总金额")).toBeNull();
});
```

- [ ] **Step 2: Run focused tests and verify the red state**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx`

Expected: FAIL because preview inputs and labels do not exist.

- [ ] **Step 3: Add controlled date state and preview callbacks**

In `DocumentEditor`:

```tsx
const [date, setDate] = useState(
  initial?.date ?? new Date().toISOString().slice(0, 10),
);
```

Restore `draft.date` when it is a string, use `date` in `payload`, and pass callbacks that update existing state:

```tsx
<DocumentPreview
  payload={payload}
  totals={totals}
  lines={lines}
  fees={fees}
  trade={trade}
  currency={currency}
  payment={payment}
  paymentNote={paymentNote}
  delivery={delivery}
  notes={notes}
  bank={bank}
  onSellerChange={setSeller}
  onBuyerChange={setBuyer}
  onDateChange={setDate}
  onValidUntilChange={setValidUntil}
  onTradeChange={setTrade}
  onPaymentNoteChange={setPaymentNote}
  onDeliveryChange={setDelivery}
  onNotesChange={setNotes}
  onBankChange={setBank}
/>
```

- [ ] **Step 4: Render accessible inline controls in the preview**

Use a shared class and explicit labels; for example:

```tsx
<input
  className="preview-inline preview-company"
  aria-label="预览公司抬头"
  value={seller.company}
  onChange={(event) => onSellerChange({ ...seller, company: event.target.value })}
/>

<input
  className="preview-inline"
  aria-label="预览客户公司"
  value={buyer.company}
  onChange={(event) => onBuyerChange({ ...buyer, company: event.target.value })}
/>

<textarea
  className="preview-inline"
  aria-label="预览付款说明"
  value={paymentNote || payment}
  onChange={(event) => onPaymentNoteChange(event.target.value)}
/>
```

Apply the same controlled pattern to seller address/contact/phone/email, buyer address/contact/email/phone/country/destination, date, valid-until, trade term, delivery, notes, and every displayed bank field. Keep document type title and automatic totals read-only.

- [ ] **Step 5: Add print-like editing styles**

Add:

```css
.preview-inline {
  width: 100%;
  min-width: 0;
  border: 1px dashed transparent;
  border-radius: 4px;
  padding: 2px 4px;
  color: inherit;
  background: transparent;
  font: inherit;
}
.preview-inline:hover,
.preview-inline:focus {
  border-color: #94a3b8;
  background: #fffef2;
  outline: none;
}
.preview-inline:focus-visible {
  box-shadow: 0 0 0 2px rgba(5, 150, 105, 0.25);
}
```

- [ ] **Step 6: Run focused tests and commit**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx tests/unit/document-local-draft.test.tsx`

Expected: PASS.

```bash
git add src/components/document/document-editor.tsx src/components/document/document-preview.tsx src/app/globals.css tests/unit/document-workspace.test.tsx
git commit -m "feat: edit document details from live preview"
```

---

### Task 2: Editable product rows and fees with read-only totals

**Files:**
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/components/document/document-preview.tsx`
- Modify: `tests/unit/document-workspace.test.tsx`

**Interfaces:**
- `DocumentPreview` consumes `onLineChange(index, nextLine)` and `onFeesChange(nextFees)`.
- Existing `calculateTotals` remains the only totals calculation path.

- [ ] **Step 1: Write failing tests for row editing and automatic totals**

Use one initial line and assert both synchronization and recalculation:

```tsx
it("edits preview product rows and recalculates read-only totals", () => {
  render(
    <DocumentEditor
      products={[]}
      settings={{}}
      companyBundles={[panvetor]}
      customers={[]}
      initial={{
        lines: [{
          productCode: "A-001",
          description: "Cap",
          quantity: 2,
          unit: "PCS",
          unitPriceMinor: 1000,
        }],
      }}
    />,
  );

  fireEvent.change(screen.getByLabelText("预览数量 1"), {
    target: { value: "3" },
  });
  fireEvent.change(screen.getByLabelText("预览单价 1"), {
    target: { value: "12.50" },
  });

  expect(screen.getByLabelText("数量 1")).toHaveProperty("value", "3");
  expect(screen.getByText("37.50", { selector: ".preview-line-total" })).toBeTruthy();
  expect(screen.queryByLabelText("编辑行金额 1")).toBeNull();
});
```

- [ ] **Step 2: Run focused test and verify failure**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx`

Expected: FAIL because preview row inputs do not exist.

- [ ] **Step 3: Wire line and fee callbacks**

Pass:

```tsx
onLineChange={(index, next) =>
  setLines(lines.map((line, current) => (current === index ? next : line)))
}
onFeesChange={setFees}
```

Render controlled inputs for product code, description, quantity, and price. Use `type="number"`, `min="0.01"`, and `step="any"` for quantity, but keep price as text to preserve existing money parsing behavior. Render line total as:

```tsx
<span className="preview-line-total">
  {formatMoney(
    Math.round(Number(line.quantity) * parseMoney(line.price || "0")),
  )}
</span>
```

- [ ] **Step 4: Make fee inputs editable while totals remain text**

Always render compact inputs for freight, other fees, and discount, including `0.00` values. Continue rendering subtotal and final total as `<p className="total">` text with no input or content-editable behavior.

- [ ] **Step 5: Verify and commit**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx tests/unit/document-calculation.test.ts`

Expected: PASS.

```bash
git add src/components/document/document-editor.tsx src/components/document/document-preview.tsx tests/unit/document-workspace.test.tsx
git commit -m "feat: edit line items from document preview"
```

---

### Task 3: Document-line image upload service and action

**Files:**
- Create: `src/modules/documents/document-line-image.ts`
- Create: `src/app/documents/image-actions.ts`
- Create: `tests/unit/document-line-image.test.ts`

**Interfaces:**
- Produces `saveDocumentLineImage(file: File, storage: Storage): Promise<string>`.
- Produces `uploadDocumentLineImageAction(formData: FormData): Promise<{ ok: true; key: string } | { ok: false; error: string }>`.

- [ ] **Step 1: Write failing service tests**

Use an in-memory storage double and real `File` values:

```ts
import { expect, it, vi } from "vitest";
import { saveDocumentLineImage } from "@/modules/documents/document-line-image";

it("stores a PNG under the document-line product path", async () => {
  const storage = { put: vi.fn(async () => undefined) };
  const file = new File([new Uint8Array([1, 2, 3])], "cap.png", {
    type: "image/png",
  });
  const key = await saveDocumentLineImage(file, storage as never);
  expect(key).toMatch(/^products\/document-lines\/.+\.png$/);
  expect(storage.put).toHaveBeenCalledOnce();
});

it("rejects unsupported and oversized files", async () => {
  const storage = { put: vi.fn() };
  await expect(
    saveDocumentLineImage(
      new File(["x"], "cap.gif", { type: "image/gif" }),
      storage as never,
    ),
  ).rejects.toThrow("仅支持 PNG 或 JPEG");
  await expect(
    saveDocumentLineImage(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "cap.jpg", {
        type: "image/jpeg",
      }),
      storage as never,
    ),
  ).rejects.toThrow("不能超过 5MB");
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm.cmd test -- tests/unit/document-line-image.test.ts`

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement validated private storage**

```ts
import { randomUUID } from "node:crypto";
import { createPrivateStorage } from "@/lib/storage";

type DocumentImageStorage = Pick<
  ReturnType<typeof createPrivateStorage>,
  "put"
>;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
};

export async function saveDocumentLineImage(
  file: File,
  storage: DocumentImageStorage,
) {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("产品图片不能超过 5MB");
  }
  const extension = extensions[file.type];
  if (!extension) throw new Error("产品图片仅支持 PNG 或 JPEG");
  const key = `products/document-lines/${randomUUID()}.${extension}`;
  await storage.put(key, Buffer.from(await file.arrayBuffer()));
  return key;
}
```

- [ ] **Step 4: Add the server action**

Create the private storage from `PRIVATE_STORAGE_DIR`, validate `formData.get("image")` is a non-empty `File`, call the service, and return a discriminated result. Catch errors and return only their readable Chinese message; do not redirect or mutate the product table.

- [ ] **Step 5: Verify and commit**

Run: `npm.cmd test -- tests/unit/document-line-image.test.ts`

Expected: PASS.

```bash
git add src/modules/documents/document-line-image.ts src/app/documents/image-actions.ts tests/unit/document-line-image.test.ts
git commit -m "feat: upload document snapshot images"
```

---

### Task 4: Preview image picker, upload, and removal

**Files:**
- Create: `src/components/document/preview-image-editor.tsx`
- Modify: `src/components/document/document-preview.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Create: `tests/unit/preview-image-editor.test.tsx`

**Interfaces:**
- `PreviewImageEditor` consumes `{ lineIndex, imageKey, productCode, products, onChange }`.
- `onChange(nextKey?: string)` updates only the current line's `productImageKey`.

- [ ] **Step 1: Write failing component tests**

Mock `uploadDocumentLineImageAction`. Assert opening the editor, selecting a catalog image, and removing an image call `onChange` with only the selected key:

```tsx
it("replaces and removes only the current line image", () => {
  const onChange = vi.fn();
  render(
    <PreviewImageEditor
      lineIndex={0}
      imageKey="products/old.jpg"
      productCode="A-001"
      products={[{ id: "p2", code: "A-002", name_en: "Cap", image_key: "products/new.jpg" }]}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "修改产品图片 1" }));
  fireEvent.change(screen.getByLabelText("从产品库选择图片"), {
    target: { value: "products/new.jpg" },
  });
  expect(onChange).toHaveBeenCalledWith("products/new.jpg");
  fireEvent.click(screen.getByRole("button", { name: "删除当前图片" }));
  expect(onChange).toHaveBeenCalledWith(undefined);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `npm.cmd test -- tests/unit/preview-image-editor.test.tsx`

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement the focused image editor**

Render the current image as a button, an expandable panel containing a native catalog `<select>`, a PNG/JPEG file input, and delete/cancel buttons. On upload, submit a `FormData` to `uploadDocumentLineImageAction`; keep the old image on failure and show the returned Chinese error with `role="status"`.

- [ ] **Step 4: Wire the editor to each preview row**

Pass `products` from `DocumentEditor` through `DocumentPreview`. Update only one line:

```tsx
onChange={(productImageKey) =>
  onLineChange(index, {
    ...line,
    ...(productImageKey ? { productImageKey } : { productImageKey: undefined }),
  })
}
```

Do not copy the selected catalog product's code, name, price, or product ID.

- [ ] **Step 5: Verify and commit**

Run: `npm.cmd test -- tests/unit/preview-image-editor.test.tsx tests/unit/document-workspace.test.tsx tests/unit/product-selection.test.ts`

Expected: PASS.

```bash
git add src/components/document/preview-image-editor.tsx src/components/document/document-preview.tsx src/components/document/document-editor.tsx tests/unit/preview-image-editor.test.tsx
git commit -m "feat: replace images from document preview"
```

---

### Task 5: Draft, export, responsive, and production regression

**Files:**
- Modify: `tests/e2e/ai-workspace.spec.ts`
- Modify: `tests/e2e/workspace-responsive.spec.ts`
- Modify: `docs/acceptance/product-catalog-import.md` after deployment.

**Interfaces:**
- Consumes all preview callbacks and image upload behavior.
- Produces verified persistence through local drafts, server snapshots, Excel/PDF, and production deployment.

- [ ] **Step 1: Add an end-to-end editable-preview journey**

Add this journey using the existing `selectSharedProduct` helper:

```ts
test("edits, restores, and saves the quotation from its preview", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("预览客户公司").fill("Preview E2E Buyer");
  await page.getByLabel("预览客户地址").fill("Madrid");
  await selectSharedProduct(page, "A-001");
  await page.getByLabel("预览产品名称 1").fill("Custom preview cap");
  await page.getByLabel("预览数量 1").fill("3");
  await page.getByLabel("预览单价 1").fill("12.50");
  await page.getByLabel("预览运费").fill("5.00");
  await page.getByLabel("预览付款说明").fill("100% before shipment");

  await expect(page.getByLabel("客户公司")).toHaveValue("Preview E2E Buyer");
  await expect(page.getByLabel("产品名称 1")).toHaveValue("Custom preview cap");
  await expect(page.getByText("TOTAL AMOUNT (USD): 42.50")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("预览客户公司")).toHaveValue("Preview E2E Buyer");
  await expect(page.getByLabel("预览产品名称 1")).toHaveValue("Custom preview cap");
  await page.getByRole("button", { name: "保存草稿" }).click();
  await expect(page).toHaveURL(/\/documents\/[a-f0-9-]+$/);
  await expect(page.getByText("Preview E2E Buyer")).toBeVisible();
  await expect(page.getByText("Custom preview cap")).toBeVisible();
});
```

- [ ] **Step 2: Add responsive assertions**

Extend the existing responsive suite:

```ts
for (const width of [375, 1024]) {
  test(`editable preview stays within ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const input = page.getByLabel("预览客户公司");
    await input.focus();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
}
```

In the product-row journey, press the uniquely named `修改产品图片 1` button, assert the catalog select and upload input are visible, then press `Escape` or the visible cancel button and assert the panel closes.

- [ ] **Step 3: Run focused browser tests**

Run:

```bash
npm.cmd run test:e2e
```

Expected: all enabled browser tests pass; environment-dependent catalog tests remain the only allowed skips.

- [ ] **Step 4: Run every quality gate**

```bash
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Expected: every command exits 0.

- [ ] **Step 5: Deploy safely**

Push `feature/quotation-pi-mvp`, create a non-empty timestamped backup of `/opt/quotation-pi/deploy/data`, verify the release archive SHA-256, and rebuild only `quotation-pi-app`:

```bash
docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app
```

Do not restart Caddy, Directus, or PostgreSQL containers.

- [ ] **Step 6: Verify production and record evidence**

Confirm `/health` is 200, app is healthy, product/company/document counts do not decrease, and manually edit one harmless test draft from the preview. Verify automatic totals, reload recovery, save, and export. Append commit, backup path and size, test counts, data counts, and browser results to `docs/acceptance/product-catalog-import.md`, commit, push, and update PR #1.
