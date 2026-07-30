# Airtable-inspired Workspace Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved Airtable-inspired light design system to the PI workspace, product picker, document routes, order route, and settings routes without changing business behavior.

**Architecture:** Keep the current Next.js App Router and server-action architecture. Add a configurable shared workspace shell for operational routes, centralize semantic UI tokens in `globals.css`, and make small markup changes only where they improve semantics or expose product metadata. Generated PDF/Excel markup and all Feishu/data services remain untouched.

**Tech Stack:** Next.js 16, React 19, TypeScript, CSS custom properties, Vitest, Testing Library, Playwright.

## Global Constraints

- `DESIGN.md` is the visual source of truth.
- Do not add a UI framework, remote font, icon dependency, or runtime package.
- Preserve draft preview, formal PI submission, versioning, and Feishu synchronization behavior.
- Do not modify PDF/Excel generation styling or persisted document schemas.
- Use a 44px minimum target, visible focus rings, text plus color for statuses, and `prefers-reduced-motion`.
- Support `375px`, `768px`, `1024px`, `1280px`, and `1440px` widths without page-level horizontal overflow.
- Production deployment is outside this plan.

## File structure

### Create

- `src/components/workspace/workspace-route-shell.tsx` — server wrapper that loads the current workspace company context and renders the shared shell.
- `tests/unit/ui-design-system.test.ts` — static contract for required semantic tokens and responsive/accessibility rules.
- `tests/unit/workspace-shell.test.tsx` — configurable shell rendering contract.
- `tests/unit/workspace-route-shell.test.tsx` — server wrapper loading contract.

### Modify

- `src/app/globals.css` — semantic tokens, shared primitives, editor, product picker, table, preview, and responsive rules.
- `src/components/workspace/workspace-shell.tsx` — configurable eyebrow, title, status, and main class.
- `src/components/workspace/workspace-nav.tsx` — small brand/navigation semantic refinements only.
- `src/components/document/workspace-toolbar.tsx` — secondary save action and primary preview action.
- `src/components/document/product-picker.tsx` — accessible search label and visible product specification/color metadata.
- `src/components/document/product-section.tsx` — section count/empty-state semantics.
- Core route pages under `src/app/documents`, `src/app/orders`, and `src/app/settings` — shared shell and page-level classes.
- Existing unit and E2E tests listed in each task.

---

### Task 1: Semantic design-token foundation

**Files:**

- Create: `tests/unit/ui-design-system.test.ts`
- Modify: `src/app/globals.css`

**Interfaces:**

- Consumes: visual rules from root `DESIGN.md`.
- Produces: semantic CSS variables named `--ui-*` and shared classes consumed by all later tasks.

- [ ] **Step 1: Write the failing token contract**

```ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve("src/app/globals.css"), "utf8");

describe("workspace design system", () => {
  it("defines the approved semantic token layer", () => {
    for (const token of [
      "--ui-canvas",
      "--ui-surface",
      "--ui-ink",
      "--ui-muted",
      "--ui-hairline",
      "--ui-brand",
      "--ui-primary",
      "--ui-primary-soft",
      "--ui-warning",
      "--ui-danger",
      "--ui-focus",
    ]) {
      expect(css).toContain(token);
    }
  });

  it("keeps accessible interaction and responsive contracts", () => {
    expect(css).toContain("min-height: 44px");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (max-width: 767px)");
  });
});
```

- [ ] **Step 2: Run the token test and verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/ui-design-system.test.ts --maxWorkers=1
```

Expected: FAIL because the `--ui-*` variables and exact mobile breakpoint do not yet exist.

- [ ] **Step 3: Add the semantic token layer and normalize primitives**

At the final token section of `src/app/globals.css`, define:

```css
:root {
  --ui-canvas: #f5f7f9;
  --ui-surface: #ffffff;
  --ui-surface-soft: #f8fafc;
  --ui-surface-hover: #f0f4f6;
  --ui-ink: #181d26;
  --ui-body: #333840;
  --ui-muted: #667085;
  --ui-hairline: #dde2e7;
  --ui-border-strong: #98a2b3;
  --ui-brand: #17324d;
  --ui-brand-hover: #214563;
  --ui-primary: #087f6b;
  --ui-primary-hover: #066a5a;
  --ui-primary-soft: #e7f4f1;
  --ui-link: #175cd3;
  --ui-success: #067647;
  --ui-success-soft: #ecfdf3;
  --ui-warning: #93370d;
  --ui-warning-soft: #fff6e0;
  --ui-danger: #b42318;
  --ui-danger-soft: #fef3f2;
  --ui-focus: rgb(8 127 107 / 24%);
  --ui-radius-xs: 4px;
  --ui-radius-sm: 6px;
  --ui-radius-md: 10px;
  --ui-radius-lg: 14px;
}
```

Map existing `--workspace-*` variables to `--ui-*`, then normalize:

```css
body {
  color: var(--ui-ink);
  background: var(--ui-canvas);
  font-family: Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont,
    "Segoe UI", "PingFang SC", "Microsoft YaHei", Arial, sans-serif;
  font-size: 14px;
  line-height: 1.55;
}

button,
.button-link,
input,
select,
textarea {
  min-height: 44px;
}

:focus-visible {
  outline: 2px solid var(--ui-primary);
  outline-offset: 2px;
  box-shadow: 0 0 0 3px var(--ui-focus);
}
```

Use `@media (max-width: 767px)` for the mobile layout contract and keep the existing reduced-motion override.

- [ ] **Step 4: Run token test and existing workspace tests**

Run:

```powershell
npm.cmd test -- tests/unit/ui-design-system.test.ts tests/unit/workspace-navigation.test.tsx tests/unit/document-workspace.test.tsx --maxWorkers=1
```

Expected: PASS.

- [ ] **Step 5: Commit the foundation**

```powershell
git add src/app/globals.css tests/unit/ui-design-system.test.ts
git commit -m "style: add workspace design token foundation"
```

---

### Task 2: Configurable shared workspace shell

**Files:**

- Create: `tests/unit/workspace-shell.test.tsx`
- Create: `tests/unit/workspace-route-shell.test.tsx`
- Create: `src/components/workspace/workspace-route-shell.tsx`
- Modify: `src/components/workspace/workspace-shell.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**

- Consumes:
  - `loadWorkspaceCompanies(): { companyIds: string[]; currentCompanyId: string }`
  - `getCompanyPresetBundle(id: string)`
- Produces:
  - `WorkspaceShellProps`
  - `WorkspaceRouteShell({ title, eyebrow, status, children })`

- [ ] **Step 1: Write the failing configurable-shell test**

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/documents",
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/app/actions", () => ({ selectWorkspaceCompany: vi.fn() }));

it("renders route-specific context in the shared workspace shell", () => {
  render(
    <WorkspaceShell
      companyBundles={[
        { company: { id: "c1", internal_name: "维万" } },
      ]}
      currentCompanyId="c1"
      eyebrow="报价与 PI"
      title="单据管理"
      status="12 份单据"
    >
      <section>route content</section>
    </WorkspaceShell>,
  );

  expect(screen.getByText("报价与 PI")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "单据管理" })).toBeTruthy();
  expect(screen.getByText("12 份单据").className).toContain(
    "workspace-status",
  );
  expect(
    screen.getByText("route content").closest("main")?.className,
  ).toContain("workspace-main");
});
```

- [ ] **Step 2: Run and verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/workspace-shell.test.tsx --maxWorkers=1
```

Expected: TypeScript/render failure because `eyebrow`, `title`, and `status` are not accepted.

- [ ] **Step 3: Implement configurable shell props**

Use this interface in `workspace-shell.tsx`:

```tsx
type WorkspaceShellProps = {
  children: ReactNode;
  companyBundles: CompanyBundle[];
  currentCompanyId: string;
  eyebrow?: string;
  title?: string;
  status?: string;
  mainClassName?: string;
};
```

Render defaults for the home editor:

```tsx
export function WorkspaceShell({
  children,
  companyBundles,
  currentCompanyId,
  eyebrow = "快速制单工作区",
  title = "创建新的 PI",
  status = "草稿",
  mainClassName = "",
}: WorkspaceShellProps) {
  const companies = companyBundles.map(({ company }) => ({
    id: company.id,
    label: company.internal_name,
  }));

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-brand">
          <span className="workspace-brand-mark" aria-hidden="true">V</span>
          <span>维万AI超级助手</span>
        </div>
        <WorkspaceNav />
        <CompanySwitcher companies={companies} currentCompanyId={currentCompanyId} />
      </aside>
      <div className="workspace-content">
        <header className="workspace-header">
          <div>
            <p>{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <div className="workspace-header-actions">
            <div className="mobile-company-switcher">
              <CompanySwitcher companies={companies} currentCompanyId={currentCompanyId} />
            </div>
            <span className="workspace-status">{status}</span>
          </div>
        </header>
        <main className={`workspace-main ${mainClassName}`.trim()}>{children}</main>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Write failing server-wrapper test**

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/modules/settings/workspace-companies", () => ({
  loadWorkspaceCompanies: () => ({
    companyIds: ["c1"],
    currentCompanyId: "c1",
  }),
}));
vi.mock("@/modules/settings/company-service", () => ({
  getCompanyPresetBundle: () => ({
    company: { id: "c1", internal_name: "维万" },
  }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/documents",
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/app/actions", () => ({ selectWorkspaceCompany: vi.fn() }));

it("loads company context for operational routes", async () => {
  const { WorkspaceRouteShell } = await import(
    "@/components/workspace/workspace-route-shell"
  );
  render(
    await WorkspaceRouteShell({
      title: "单据管理",
      eyebrow: "报价与 PI",
      status: "12 份单据",
      children: <p>documents</p>,
    }),
  );
  expect(screen.getByRole("heading", { name: "单据管理" })).toBeTruthy();
  expect(screen.getByLabelText("当前公司")).toHaveProperty("value", "c1");
});
```

- [ ] **Step 5: Run wrapper test and verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/workspace-route-shell.test.tsx --maxWorkers=1
```

Expected: FAIL because `workspace-route-shell.tsx` does not exist.

- [ ] **Step 6: Implement the server wrapper**

```tsx
import type { ReactNode } from "react";
import { getCompanyPresetBundle } from "@/modules/settings/company-service";
import { loadWorkspaceCompanies } from "@/modules/settings/workspace-companies";
import { WorkspaceShell } from "./workspace-shell";

export async function WorkspaceRouteShell({
  children,
  title,
  eyebrow,
  status,
  mainClassName = "workspace-route",
}: {
  children: ReactNode;
  title: string;
  eyebrow: string;
  status: string;
  mainClassName?: string;
}) {
  const { companyIds, currentCompanyId } = loadWorkspaceCompanies();
  return (
    <WorkspaceShell
      companyBundles={companyIds.map(getCompanyPresetBundle)}
      currentCompanyId={currentCompanyId}
      eyebrow={eyebrow}
      title={title}
      status={status}
      mainClassName={mainClassName}
    >
      {children}
    </WorkspaceShell>
  );
}
```

- [ ] **Step 7: Style shell branding and header status**

Add rules for `.workspace-brand-mark`, `.workspace-status`, sidebar hover, active rail, header border, and mobile selector. Keep icons as the existing consistent stroke SVG set.

- [ ] **Step 8: Run shell tests**

Run:

```powershell
npm.cmd test -- tests/unit/workspace-shell.test.tsx tests/unit/workspace-route-shell.test.tsx tests/unit/workspace-navigation.test.tsx --maxWorkers=1
```

Expected: PASS.

- [ ] **Step 9: Commit the shared shell**

```powershell
git add src/components/workspace src/app/globals.css tests/unit/workspace-shell.test.tsx tests/unit/workspace-route-shell.test.tsx
git commit -m "feat: make workspace shell reusable across routes"
```

---

### Task 3: Image-first product picker and editor action hierarchy

**Files:**

- Modify: `tests/unit/product-source-picker.test.tsx`
- Modify: `tests/unit/document-workspace.test.tsx`
- Modify: `src/components/document/product-picker.tsx`
- Modify: `src/components/document/product-section.tsx`
- Modify: `src/components/document/workspace-toolbar.tsx`
- Modify: `src/app/globals.css`
- Modify: `tests/e2e/workspace-responsive.spec.ts`
- Modify: `tests/e2e/ai-workspace.spec.ts`
- Modify: `tests/e2e/pi-product-picker.spec.ts`

**Interfaces:**

- Consumes: existing `ProductOption.description` and `ProductOption.colorOptions`.
- Produces: visible product metadata rows and `.button-secondary` action hierarchy; no product data-model changes.

- [ ] **Step 1: Add failing product-card assertions**

Extend the existing selected-source test product:

```ts
const product = {
  id: "source-b:record-c01",
  code: "C01",
  name_en: "Car towel",
  description: "40 × 40 cm · 500 GSM",
  colorOptions: ["Blue", "Gray"],
  image_key: "",
  sourceId: "source-b",
  sourceRecordId: "record-c01",
  sourceName: "Company B catalog",
};
```

After opening the picker, assert:

```ts
expect(await screen.findByText("40 × 40 cm · 500 GSM")).toBeTruthy();
expect(screen.getByText("颜色：Blue、Gray")).toBeTruthy();
expect(screen.getByLabelText("搜索产品").getAttribute("placeholder")).toBe(
  "搜索 SKU、简称或规格",
);
```

- [ ] **Step 2: Add failing toolbar hierarchy assertion**

In `document-workspace.test.tsx`:

```ts
it("uses a secondary save action and a single primary PI preview action", () => {
  render(
    <DocumentEditor
      products={[]}
      settings={{}}
      companyBundles={[panvetor]}
      customers={[]}
      initial={{ type: "PI" }}
    />,
  );
  expect(
    screen.getByRole("button", { name: "保存草稿" }).className,
  ).toContain("button-secondary");
  expect(
    screen.getByRole("button", { name: "预览 PI" }).className,
  ).toContain("button-primary");
});
```

- [ ] **Step 3: Run focused tests and verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/product-source-picker.test.tsx tests/unit/document-workspace.test.tsx --maxWorkers=1
```

Expected: FAIL on missing metadata, search label, and button classes.

- [ ] **Step 4: Implement accessible product metadata**

Replace the unlabeled search input with:

```tsx
<label className="product-picker-search">
  <span>搜索产品</span>
  <input
    autoFocus
    aria-label="搜索产品"
    placeholder="搜索 SKU、简称或规格"
    value={query}
    onChange={(event) => setQuery(event.target.value)}
    onKeyDown={(event) => {
      if (event.key === "Enter") event.preventDefault();
    }}
  />
</label>
```

Inside each `.product-result`, render:

```tsx
<span className="product-result-copy">
  <b className="product-result-code">{product.code}</b>
  <span className="product-result-name" title={product.name_en}>
    {product.name_en}
  </span>
  {product.description ? (
    <small className="product-result-spec">{product.description}</small>
  ) : null}
  {product.colorOptions?.length ? (
    <small className="product-result-colors">
      颜色：{product.colorOptions.join("、")}
    </small>
  ) : null}
</span>
```

Keep the existing button `aria-label` so selecting by SKU/name remains stable.

Update product-search selectors in the three listed E2E files from
`getByPlaceholder("搜索产品代码或名称")` to
`getByRole("textbox", { name: "搜索产品" })`. This is an intentional
accessibility contract change; product-selection behavior remains unchanged.

- [ ] **Step 5: Implement action hierarchy**

In `workspace-toolbar.tsx`:

```tsx
<button
  className="button-secondary"
  type="submit"
  name="intent"
  value="draft"
  disabled={saving}
>
  {saving ? "正在保存…" : "保存草稿"}
</button>
{type === "PI" ? (
  <button
    className="button-primary"
    type="submit"
    name="intent"
    value="preview"
    disabled={saving}
  >
    {saving ? "正在生成预览…" : "预览 PI"}
  </button>
) : null}
```

Add `产品（${lines.length}）` as a small count beside the product section title and an empty-state hint when `lines.length === 0`; do not change heading text used by current tests.

- [ ] **Step 6: Style product cards and action variants**

Define:

```css
.button-primary { background: var(--ui-primary); color: #fff; }
.button-secondary {
  background: var(--ui-surface);
  color: var(--ui-ink);
  border: 1px solid var(--ui-hairline);
}
.product-result {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  min-height: 92px;
  padding: 12px;
  border: 1px solid var(--ui-hairline);
  background: var(--ui-surface);
}
.product-result-name {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.product-result-spec,
.product-result-colors { color: var(--ui-muted); }
```

Reserve image dimensions and add border/focus selected feedback without layout movement.

- [ ] **Step 7: Run focused tests**

Run:

```powershell
npm.cmd test -- tests/unit/product-source-picker.test.tsx tests/unit/document-workspace.test.tsx --maxWorkers=1
```

Expected: PASS.

- [ ] **Step 8: Commit picker/editor hierarchy**

```powershell
git add src/components/document src/app/globals.css tests/unit/product-source-picker.test.tsx tests/unit/document-workspace.test.tsx
git commit -m "style: refine product picker and PI action hierarchy"
```

---

### Task 4: Migrate operational routes into the shared shell

**Files:**

- Modify: `src/app/documents/page.tsx`
- Modify: `src/app/documents/new/page.tsx`
- Modify: `src/app/documents/[id]/page.tsx`
- Modify: `src/app/documents/[id]/edit/page.tsx`
- Modify: `src/app/documents/[id]/preview/page.tsx`
- Modify: `src/app/orders/page.tsx`
- Modify: `src/app/settings/page.tsx`
- Modify: `src/app/settings/products/page.tsx`
- Modify: `src/app/settings/companies/page.tsx`
- Modify: `tests/unit/document-detail-page.test.tsx`
- Modify: `tests/unit/draft-preview-page.test.tsx`
- Modify: `tests/e2e/workspace-responsive.spec.ts`
- Modify: `src/app/globals.css`

**Interfaces:**

- Consumes: `WorkspaceRouteShell` from Task 2.
- Produces: consistent `.workspace-route`, `.route-toolbar`, `.data-table`, `.status-badge`, and `.route-card-grid` markup across core routes.

- [ ] **Step 1: Add failing shared-shell route expectations**

In `document-detail-page.test.tsx`:

```ts
vi.mock("@/components/workspace/workspace-route-shell", () => ({
  WorkspaceRouteShell: async ({
    children,
    title,
  }: {
    children: React.ReactNode;
    title: string;
  }) => (
    <div data-testid="workspace-route-shell" data-title={title}>
      {children}
    </div>
  ),
}));
```

Then assert:

```ts
expect(
  screen.getByTestId("workspace-route-shell").getAttribute("data-title"),
).toBe("PI-20260729-0001");
expect(screen.getByText("已导出").className).toContain("status-badge");
```

In `draft-preview-page.test.tsx`, mock the same wrapper and assert title
`PI 预览` and status class `status-badge status-warning`.

- [ ] **Step 2: Extend responsive E2E route coverage**

Replace the legacy-route loop with:

```ts
for (const route of [
  "/documents",
  "/orders",
  "/settings",
  "/settings/products",
  "/settings/companies",
]) {
  test(`workspace route ${route} uses the shared shell without overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto(route);
    await expect(page.locator(".workspace-shell")).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
}
```

- [ ] **Step 3: Run unit route tests and verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/document-detail-page.test.tsx tests/unit/draft-preview-page.test.tsx --maxWorkers=1
```

Expected: FAIL because route pages do not render `WorkspaceRouteShell` or shared status classes.

- [ ] **Step 4: Wrap document pages**

Implement the document-list route with this exact page shape while preserving
the current `q`, `rows`, `listDocuments`, and `formatMoney` declarations:

```tsx
return (
  <WorkspaceRouteShell
    eyebrow="报价与 PI"
    title="单据管理"
    status={`${rows.length} 份单据`}
  >
    <section className="workspace-route-page">
      <div className="route-toolbar">
        <div className="route-toolbar-copy">
          <p className="route-kicker">报价与 PI 历史</p>
          <p className="route-summary">按编号或客户名称查找历史单据。</p>
        </div>
        <Link className="button-link button-primary" href="/documents/new">
          新建单据
        </Link>
      </div>
      <form className="route-search">
        <label>
          搜索单据
          <input
            name="q"
            defaultValue={q}
            placeholder="编号或客户名称"
          />
        </label>
        <button className="button-secondary">搜索</button>
      </form>
      <div className="panel table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>类型</th>
              <th>客户</th>
              <th>金额</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><Link href={`/documents/${row.id}`}>{row.number}</Link></td>
                <td>{row.type}</td>
                <td>{row.buyer_company}</td>
                <td>{row.currency} {formatMoney(row.total_minor)}</td>
                <td>
                  <span className="status-badge status-warning">
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  </WorkspaceRouteShell>
);
```

Document list uses a labeled search field, a secondary search button, and
`className="data-table"` on its table. Document detail and draft preview keep
their existing image/PDF URLs and submit/export components unchanged.

- [ ] **Step 5: Wrap order and settings pages**

Use:

```tsx
<WorkspaceRouteShell
  eyebrow="供应链协作"
  title="采购跟进"
  status={`${workOrders.length} 个订单`}
>
  <section className="workspace-route-page">...</section>
</WorkspaceRouteShell>
```

For products and companies, set route-specific titles/status counts and retain
all existing server actions. Product cards receive `.catalog-card-actions`;
company rows become `.company-list`/`.company-list-item` without changing form
inputs or action payloads.

- [ ] **Step 6: Add shared route styling**

Implement:

```css
.workspace-route { padding: 24px; }
.workspace-route-page { display: grid; gap: 20px; }
.route-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px;
  border: 1px solid var(--ui-hairline);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-surface);
}
.status-badge {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
}
.status-success { color: var(--ui-success); background: var(--ui-success-soft); }
.status-warning { color: var(--ui-warning); background: var(--ui-warning-soft); }
.data-table thead { background: var(--ui-surface-soft); }
.data-table th { font-size: 12px; color: var(--ui-muted); }
.data-table td { height: 56px; border-color: var(--ui-hairline); }
```

At `<768px`, stack route toolbars/actions and keep tables inside `.table-scroll`.

- [ ] **Step 7: Run route unit tests**

Run:

```powershell
npm.cmd test -- tests/unit/document-detail-page.test.tsx tests/unit/draft-preview-page.test.tsx tests/unit/workspace-navigation.test.tsx --maxWorkers=1
```

Expected: PASS.

- [ ] **Step 8: Run responsive route E2E**

Run:

```powershell
npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts
```

Expected: all workspace responsive tests PASS, including the five shared-shell routes.

- [ ] **Step 9: Commit route migration**

```powershell
git add src/app src/components/workspace src/app/globals.css tests/unit/document-detail-page.test.tsx tests/unit/draft-preview-page.test.tsx tests/e2e/workspace-responsive.spec.ts
git commit -m "style: unify operational routes in workspace shell"
```

---

### Task 5: PI editor, preview, table, and responsive polish

**Files:**

- Modify: `tests/unit/ui-design-system.test.ts`
- Modify: `tests/e2e/workspace-responsive.spec.ts`
- Modify: `src/app/globals.css`
- Modify: `src/components/document/document-preview.tsx` only if a semantic class is needed; do not change preview data.

**Interfaces:**

- Consumes: semantic token layer and existing `.workspace-grid`, `.editor-form`, `.document-sheet`, `.line-edit`, and `.document-preview-*` markup.
- Produces: final desktop/tablet/mobile layout and visual states.

- [ ] **Step 1: Add failing CSS contract assertions**

Add:

```ts
it("defines operational editor and preview surfaces", () => {
  for (const selector of [
    ".editor-form > .panel",
    ".line-edit",
    ".product-picker-backdrop",
    ".document-sheet",
    ".document-preview-image-link",
    ".data-table",
  ]) {
    expect(css).toContain(selector);
  }
  expect(css).toContain("font-variant-numeric: tabular-nums");
});
```

- [ ] **Step 2: Add failing visual E2E assertions**

Add to `workspace-responsive.spec.ts`:

```ts
test("desktop exposes one primary PI action and a paper-like preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByLabel("单据类型").selectOption("PI");
  await expect(page.getByRole("button", { name: "预览 PI" })).toHaveCSS(
    "background-color",
    "rgb(8, 127, 107)",
  );
  await expect(page.getByRole("button", { name: "保存草稿" })).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(page.locator(".document-sheet")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
});
```

- [ ] **Step 3: Run CSS unit test and verify RED**

Run:

```powershell
npm.cmd test -- tests/unit/ui-design-system.test.ts --maxWorkers=1
```

Expected: FAIL on missing selector contracts or tabular numeric styling.

- [ ] **Step 4: Implement final visual system**

Refine, without changing document content:

- editor panels: `20px` padding, 1px hairline border, 14px radius, restrained shadow;
- section headings: 18px/650 weight and consistent bottom spacing;
- line editor: neutral row separators, fixed image reservation, aligned label tops;
- product picker: z-index scale `30/50/100`, modal shadow, bottom sheet under `768px`;
- document sheet: 4px radius, paper shadow, sticky only at desktop;
- document preview viewer: pale-gray surround and centered 893px sheet;
- tables: tabular numbers for money, quantity, PI number, and SKU;
- warning/error/success states: semantic soft surfaces and dark text;
- long names: two-line clamp in lists, full wrapping in editor/preview;
- all transitions: color/opacity/shadow in `150–200ms`;
- reduced motion: current near-zero override retained.

- [ ] **Step 5: Run CSS and component tests**

Run:

```powershell
npm.cmd test -- tests/unit/ui-design-system.test.ts tests/unit/document-workspace.test.tsx tests/unit/product-source-picker.test.tsx --maxWorkers=1
```

Expected: PASS.

- [ ] **Step 6: Run responsive E2E**

Run:

```powershell
npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts
```

Expected: PASS at all configured widths with no page-level overflow.

- [ ] **Step 7: Commit visual polish**

```powershell
git add src/app/globals.css src/components/document tests/unit/ui-design-system.test.ts tests/e2e/workspace-responsive.spec.ts
git commit -m "style: polish PI workspace responsive experience"
```

---

### Task 6: Full verification and handoff

**Files:**

- Modify only if verification reveals a regression directly caused by Tasks 1–5.

**Interfaces:**

- Consumes: all completed redesign tasks.
- Produces: verified branch and evidence for review; no production deployment.

- [ ] **Step 1: Inspect the final diff**

Run:

```powershell
git status --short
git diff --check
git diff --stat 4a965f5..HEAD
```

Expected: only approved UI, test, and plan files; `git diff --check` exits 0.

- [ ] **Step 2: Run full repository verification**

Run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/agent/verify.ps1 -Mode Full
```

Expected:

- ESLint exits 0.
- TypeScript exits 0.
- All Vitest files/tests pass.
- Next.js production build exits 0.

- [ ] **Step 3: Run the focused browser acceptance suite**

Run:

```powershell
npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts tests/e2e/pi-product-picker.spec.ts
```

Expected: all selected Playwright tests PASS against the isolated E2E database.

- [ ] **Step 4: Review against the approved specification**

Confirm:

- shared shell appears on all core routes;
- primary/secondary action hierarchy is consistent;
- product cards expose image, SKU, two-line name, specification, and colors;
- PI preview remains document-like and uses the same image/PDF endpoints;
- `375px` has no page-level overflow;
- focus, loading, disabled, warning, error, and status states remain readable;
- no document, database, Feishu, export, or deployment service changed.

- [ ] **Step 5: Commit any verification-only corrections**

If and only if Task 6 required corrections:

```powershell
git add -u -- src/app src/components tests
git commit -m "fix: resolve UI redesign verification findings"
```

- [ ] **Step 6: Push the verified branch**

```powershell
git push origin feature/multi-tenant-product-sources
```

Expected: remote branch contains every redesign commit and the worktree is clean.
