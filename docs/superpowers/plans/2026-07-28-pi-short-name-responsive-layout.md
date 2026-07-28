# PI Product Short Name and Responsive Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make PI product lines use the catalog short name with English fallback and automatically reflow crowded fields into two rows without restricting PI generation.

**Architecture:** Keep the existing `description` field as the saved and exported product label so no document or Feishu schema migration is needed. Change only the Feishu catalog-to-picker mapping and the product-line presentation layer, with focused unit/component tests covering fallback, manual editing, empty values, and responsive CSS hooks.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest, Testing Library, CSS Grid.

## Global Constraints

- Prefer catalog “产品简称”; use English name only when the short name is empty.
- Do not join short name and English name with a slash.
- The PI field remains manually editable, may be empty, and must never block PI generation.
- Preserve the existing `DocumentLine.description` storage and export/sync interfaces.
- Product search must continue matching SKU, short name, and English name.
- Reflow must avoid horizontal scrolling on medium and mobile widths.

---

### Task 1: Catalog Short-Name Mapping

**Files:**
- Modify: `src/modules/products/feishu-catalog.ts`
- Modify: `src/components/document/product-picker-model.ts`
- Test: `tests/unit/feishu-product-mapping.test.ts`
- Test: `tests/unit/product-selection.test.ts`

**Interfaces:**
- Consumes: `FeishuCatalogProduct.shortName`, `FeishuCatalogProduct.nameEn`, and `ProductOption.name_en`.
- Produces: `toProductOption(product).name_en`, containing the short name or English fallback, and optional searchable aliases that do not affect the displayed PI short name.

- [ ] **Step 1: Write failing mapping tests**

```ts
expect(toProductOption(productWithBothNames).name_en).toBe("汽车毛巾");
expect(toProductOption(productWithoutShortName).name_en).toBe("Car Towel");
```

Add a product selection assertion showing `createLineFromProduct()` places only `name_en` into `description`, while the existing search test still matches the English alias when a short name is displayed.

- [ ] **Step 2: Run tests to verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/feishu-product-mapping.test.ts tests/unit/product-selection.test.ts
```

Expected: the current slash-joined name assertion fails.

- [ ] **Step 3: Implement the minimal mapping**

In `toProductOption`, replace the joined display value with:

```ts
name_en: product.shortName || product.nameEn || product.sku,
searchAliases: [product.shortName, product.nameEn].filter(Boolean),
```

Extend `ProductOption` with:

```ts
searchAliases?: string[];
```

Extend `filterProducts` so the search term may match any alias while `createLineFromProduct` continues assigning only `product.name_en`:

```ts
(product.searchAliases ?? []).some((alias) =>
  alias.toLowerCase().includes(term),
)
```

- [ ] **Step 4: Run focused verification**

Run:

```powershell
npm.cmd test -- tests/unit/feishu-product-mapping.test.ts tests/unit/product-selection.test.ts
npm.cmd run typecheck
```

Expected: all selected tests pass and TypeScript exits with code 0.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/products/feishu-catalog.ts src/components/document/product-picker-model.ts tests/unit/feishu-product-mapping.test.ts tests/unit/product-selection.test.ts
git commit -m "feat: use catalog short names in PI lines"
```

### Task 2: Editable Short-Name Field and Adaptive Two-Row Layout

**Files:**
- Modify: `src/components/document/document-line-editor.tsx`
- Modify: `src/components/document/document-preview.tsx`
- Modify: `src/app/globals.css`
- Test: `tests/unit/document-workspace.test.tsx`

**Interfaces:**
- Consumes: `EditableLine.description` and `onChange(nextLine)`.
- Produces: a textarea labeled “产品简称” and responsive `.line-edit` grid areas.

- [ ] **Step 1: Write failing component tests**

Update the existing workspace test to assert:

```ts
expect(screen.getByLabelText("产品简称").tagName).toBe("TEXTAREA");
fireEvent.change(screen.getByLabelText("产品简称"), {
  target: { value: "" },
});
expect(JSON.parse(screen.getByRole("textbox", { hidden: true }).getAttribute("value") ?? "{}")).not.toBeNull();
```

Use the form’s hidden `payload` input directly and assert:

```ts
expect(JSON.parse(payload.value).lines[0].description).toBe("");
```

Also assert the editor row contains the CSS classes used by the responsive layout.

- [ ] **Step 2: Run the component test to verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/document-workspace.test.tsx
```

Expected: no field with accessible name “产品简称” exists.

- [ ] **Step 3: Update labels without adding validation**

In `document-line-editor.tsx`, change the visible and accessible label:

```tsx
<label className="line-name">
  产品简称
  <textarea
    aria-label={`产品简称${suffix}`}
    rows={2}
    value={line.description}
    onChange={(event) =>
      onChange({ ...line, description: event.target.value })
    }
  />
</label>
```

In `document-preview.tsx`, change the accessible preview label to `预览产品简称`. Do not add `required`, `minLength`, `maxLength`, or submit guards.

- [ ] **Step 4: Implement adaptive CSS grid areas**

Assign editor fields these classes:

```tsx
className="line-code"
className="line-name"
className="line-color"
className="line-quantity"
className="line-price"
```

Use grid areas for wide layouts:

```css
.line-edit {
  grid-template-areas: "image code name color quantity price actions";
}
```

At a medium breakpoint, reflow to:

```css
@media (max-width: 1280px) {
  .line-edit {
    grid-template-areas:
      "image code name name color"
      "image quantity price actions actions";
    grid-template-columns: 72px minmax(105px, .8fr) minmax(180px, 1.5fr) minmax(110px, .8fr) minmax(110px, .8fr);
  }
}
```

Keep the existing mobile breakpoint, placing each label and actions across the available content column. Ensure `.line-name textarea` remains two rows and wraps naturally.

- [ ] **Step 5: Run focused verification**

Run:

```powershell
npm.cmd test -- tests/unit/document-workspace.test.tsx tests/unit/document-local-draft.test.tsx
npm.cmd run typecheck
npm.cmd run lint
```

Expected: all selected tests pass and both static checks exit with code 0.

- [ ] **Step 6: Commit**

```powershell
git add src/components/document/document-line-editor.tsx src/components/document/document-preview.tsx src/app/globals.css tests/unit/document-workspace.test.tsx
git commit -m "feat: adapt PI product lines to available width"
```

### Task 3: Regression, Production Build, Deployment, and Acceptance

**Files:**
- Modify: `docs/acceptance/quotation-pi-mvp.md`

**Interfaces:**
- Consumes: completed short-name mapping and responsive editor.
- Produces: verified branch, deployed production image, and written acceptance evidence.

- [ ] **Step 1: Run the complete verification suite**

Run:

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
git diff --check
```

Expected: zero test failures, zero type/lint errors, successful Next.js production build, and no whitespace errors.

- [ ] **Step 2: Inspect the final diff**

Run:

```powershell
git diff origin/main...HEAD -- src/modules/products/feishu-catalog.ts src/components/document/product-picker-model.ts src/components/document/document-line-editor.tsx src/components/document/document-preview.tsx src/app/globals.css
```

Confirm that no `required`, length restriction, or submit blocker was added to the short-name field.

- [ ] **Step 3: Deploy the committed source**

Archive the exact committed `HEAD`, back up `/opt/quotation-pi/deploy/data` and `/opt/quotation-pi/deploy/.env`, rebuild only the `app` service, and wait for:

```text
quotation-pi-app ... Up ... (healthy)
{"status":"ok"}
```

- [ ] **Step 4: Perform production acceptance**

Open a new PI, choose:

```text
SKU: C01-500-40X40
Expected displayed name: 单面扭圈汽车吸水毛巾
```

Confirm the English name is not slash-appended, clear and retype the short name, and verify the PI can still be saved/exported with an empty or custom short name.

- [ ] **Step 5: Record evidence and commit**

Append the test counts, production health result, and acceptance result to `docs/acceptance/quotation-pi-mvp.md`, then:

```powershell
git add docs/acceptance/quotation-pi-mvp.md
git commit -m "docs: record PI short-name layout acceptance"
git push
```
