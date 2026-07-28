# 维万 AI 超级助手工作区 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把首页升级为“维万AI超级助手”快速制单工作区，预设维万与 Panvetor，并保留共享产品目录和实时 PI 预览。

**Architecture:** 在现有 Next.js App Router 应用上增加可复用的工作区外壳和分区组件，保持单据快照、导出和产品目录逻辑不变。公司预设由幂等服务函数维护，维万映射现有默认公司，Panvetor 以不完整状态创建并在正式 PI 生成前校验。

**Tech Stack:** Next.js 16、React 19、TypeScript、SQLite/better-sqlite3、Vitest、Playwright、原生 CSS。

## Global Constraints

- 产品名称固定为“维万AI超级助手”。
- 首屏顺序固定为客户资料 → 产品选择 → 费用与条款 → 保存/导出。
- 维万和 Panvetor 暂时共享全部产品，不增加产品归属字段。
- 维万是首次默认公司，之后沿用上次选择。
- Panvetor 资料未完善前允许保存草稿，但不得生成正式 PI。
- 不实现人员账号、权限或产品/账户归属后台，只预留导航位置。
- 颜色令牌：主色 `#1E3A5F`、操作色 `#059669`、背景 `#F8FAFC`、正文 `#0F172A`、边框 `#E4E7EB`。
- 交互高度至少 44px；支持键盘焦点、375px 无横向滚动和 `prefers-reduced-motion`。

---

### Task 1: 幂等预设维万与 Panvetor

**Files:**
- Create: `src/modules/settings/workspace-companies.ts`
- Modify: `src/modules/settings/company-schemas.ts`
- Modify: `src/modules/settings/company-service.ts`
- Test: `tests/integration/workspace-companies.test.ts`

**Interfaces:**
- Produces: `ensureWorkspaceCompanies(): { viwanId: string; panvetorId: string }`
- Produces: `isCompanyComplete(company: CompanyProfileRow): boolean`
- Produces: `renameCompanyInternalName(id: string, internalName: string): string`
- Produces: `saveIncompleteCompanyProfile(input: { internalName: string; company: string }): string`
- Produces: `listWorkspaceProducts(companyId: string): ProductRow[]`
- Consumes: `listCompanyProfiles`, `saveCompanyProfile`, `setDefaultCompany`

- [ ] **Step 1: Write the failing integration tests**

```ts
it("creates Viwan and Panvetor exactly once", () => {
  const first = ensureWorkspaceCompanies();
  const second = ensureWorkspaceCompanies();
  expect(second).toEqual(first);
  expect(listCompanyProfiles().filter(x => ["维万", "Panvetor"].includes(x.internal_name))).toHaveLength(2);
  expect(getPreferredCompany()?.id).toBe(first.viwanId);
});

it("keeps all products shared between both companies", () => {
  const { viwanId, panvetorId } = ensureWorkspaceCompanies();
  expect(listWorkspaceProducts(viwanId).map(x => x.code)).toEqual(listWorkspaceProducts(panvetorId).map(x => x.code));
});

it("marks an empty Panvetor profile incomplete", () => {
  const { panvetorId } = ensureWorkspaceCompanies();
  expect(isCompanyComplete(getCompanyProfile(panvetorId)!)).toBe(false);
});
```

- [ ] **Step 2: Run the focused tests and verify failure**

Run: `npm.cmd test -- tests/integration/workspace-companies.test.ts`

Expected: FAIL because `ensureWorkspaceCompanies` and `isCompanyComplete` do not exist.

- [ ] **Step 3: Implement the preset service**

```ts
export function isCompanyComplete(company: CompanyProfileRow) {
  return Boolean(company.company.trim() && company.address.trim() && company.phone.trim());
}

export function ensureWorkspaceCompanies() {
  const profiles = listCompanyProfiles(true);
  let viwan = profiles.find(x => x.internal_name === "维万");
  if (!viwan) {
    const legacy = profiles.find(x => x.is_default) ?? profiles[0];
    const id = legacy
      ? renameCompanyInternalName(legacy.id, "维万")
      : saveCompanyProfile({ internalName:"维万", company:"维万", address:"待完善", phone:"待完善", email:"" });
    viwan = getCompanyProfile(id)!;
  }
  let panvetor = listCompanyProfiles(true).find(x => x.internal_name === "Panvetor");
  if (!panvetor) {
    const id = saveIncompleteCompanyProfile({ internalName:"Panvetor", company:"Panvetor" });
    panvetor = getCompanyProfile(id)!;
  }
  setDefaultCompany(viwan.id);
  return { viwanId:viwan.id, panvetorId:panvetor.id };
}

export function listWorkspaceProducts(_companyId: string) {
  return listProducts();
}
```

`saveIncompleteCompanyProfile` writes empty address/phone directly through a validated internal persistence function; public settings forms continue to require address and phone.

- [ ] **Step 4: Run integration and existing company tests**

Run: `npm.cmd test -- tests/integration/workspace-companies.test.ts tests/integration/company-presets.test.ts`

Expected: both files PASS and repeated bootstrap creates only two named presets.

- [ ] **Step 5: Commit**

```bash
git add src/modules/settings/workspace-companies.ts src/modules/settings/company-schemas.ts src/modules/settings/company-service.ts tests/integration/workspace-companies.test.ts
git commit -m "feat: bootstrap workspace companies"
```

### Task 2: 建立工作区外壳与导航

**Files:**
- Create: `src/components/workspace/workspace-shell.tsx`
- Create: `src/components/workspace/workspace-nav.tsx`
- Create: `src/components/workspace/company-switcher.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/unit/workspace-navigation.test.tsx`

**Interfaces:**
- Produces: `WorkspaceShell({ children, companyBundles, currentCompanyId })`
- Produces: navigation items with exact hrefs `/`, `/documents`, `/settings/products`, `/settings`, plus disabled “账号与权限”
- Consumes: `ensureWorkspaceCompanies`, `getPreferredCompany`, `getCompanyPresetBundle`

- [ ] **Step 1: Write navigation model tests**

```ts
expect(workspaceNavItems.map(x => x.label)).toEqual(["工作台","单据管理","产品目录","客户资料","公司设置","账号与权限"]);
expect(workspaceNavItems.find(x => x.label === "账号与权限")?.disabled).toBe(true);
```

- [ ] **Step 2: Verify the tests fail**

Run: `npm.cmd test -- tests/unit/workspace-navigation.test.tsx`

Expected: FAIL because `workspaceNavItems` is missing.

- [ ] **Step 3: Implement the navigation and shell**

```tsx
export const workspaceNavItems = [
  { label:"工作台", href:"/", icon:"grid" },
  { label:"单据管理", href:"/documents", icon:"file" },
  { label:"产品目录", href:"/settings/products", icon:"package" },
  { label:"客户资料", href:"/#customer", icon:"users" },
  { label:"公司设置", href:"/settings/companies", icon:"building" },
  { label:"账号与权限", icon:"shield", disabled:true },
] as const;
```

`WorkspaceShell` renders semantic `<aside>`, `<nav>`, `<header>` and `<main>` regions, uses inline SVG icons from one consistent 20px stroke set, and shows the company switcher at the bottom of the sidebar.

- [ ] **Step 4: Update metadata and route entry**

```ts
export const metadata = {
  title: "维万AI超级助手",
  description: "外贸报价单与 PI 快速制单工作区",
};
```

Replace the card-based `/` page with the same server-side data loader currently used by `/documents/new`, then render `WorkspaceShell` + `DocumentEditor` directly.

- [ ] **Step 5: Run focused tests and production typecheck**

Run: `npm.cmd test -- tests/unit/workspace-navigation.test.tsx && npm.cmd run typecheck`

Expected: PASS with no TypeScript error.

- [ ] **Step 6: Commit**

```bash
git add src/components/workspace src/app/layout.tsx src/app/page.tsx tests/unit/workspace-navigation.test.tsx
git commit -m "feat: add AI workspace shell"
```

### Task 3: 将单据编辑器重组为客户优先工作流

**Files:**
- Create: `src/components/document/customer-section.tsx`
- Create: `src/components/document/product-section.tsx`
- Create: `src/components/document/terms-section.tsx`
- Create: `src/components/document/document-preview.tsx`
- Create: `src/components/document/workspace-toolbar.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/components/document/company-fields.tsx`
- Test: `tests/unit/document-workspace.test.tsx`

**Interfaces:**
- `CustomerSection` consumes `{ buyer, customers, onChange }`
- `ProductSection` consumes `{ products, lines, onAdd, onLineChange, onRemove, onMove }`
- `TermsSection` consumes current fee/payment/bank state without owning persistence
- `DocumentPreview` consumes the already-built `payload` and `totals`
- `WorkspaceToolbar` consumes `{ type, dirty, companyComplete }`

- [ ] **Step 1: Write behavior tests for section order and incomplete company state**

```tsx
render(<DocumentEditor {...fixtureProps} />);
const headings = screen.getAllByRole("heading", { level:2 }).map(x => x.textContent);
expect(headings.slice(0,3)).toEqual(["1 客户资料","2 客户需要的产品","付款与运输条款"]);
expect(screen.getByText("PI 实时预览")).toBeVisible();
```

For Panvetor fixture data with empty address/phone:

```tsx
expect(screen.getByText("公司资料待完善")).toBeVisible();
expect(screen.getByRole("button", { name:"生成正式 PI" })).toBeDisabled();
expect(screen.getByRole("button", { name:"保存草稿" })).toBeEnabled();
```

- [ ] **Step 2: Verify focused tests fail**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx`

Expected: FAIL because sections and incomplete-company state do not exist.

- [ ] **Step 3: Extract customer and product sections without changing state ownership**

```tsx
<CustomerSection id="customer" step={1} buyer={buyer} customers={customers} onChange={setBuyer} />
<ProductSection step={2} products={products} lines={lines} onAdd={add} onLineChange={updateLine} onRemove={removeLine} onMove={move} />
```

Keep `buyer`, `lines`, `seller`, prices and all payload construction inside `DocumentEditor` so document snapshots remain byte-compatible with current validation/export code.

- [ ] **Step 4: Add the workspace toolbar and formal-generation guard**

```ts
const companyComplete = Boolean(seller.company.trim() && seller.address.trim() && seller.phone.trim());
const formalDisabled = type === "PI" && !companyComplete;
```

Render “保存草稿” as the current submit action. Render “生成正式 PI” only as a disabled explanatory control in this iteration; existing export links remain available after a valid draft is saved.

- [ ] **Step 5: Extract preview and terms rendering**

Move JSX only; preserve calculations, payment defaults, bank binding and current document-local seller edits.

- [ ] **Step 6: Run editor, export and E2E regression tests**

Run: `npm.cmd test -- tests/unit/document-workspace.test.tsx tests/unit/export.test.ts tests/unit/document-validation.test.ts`

Expected: PASS with unchanged totals and exports.

- [ ] **Step 7: Commit**

```bash
git add src/components/document tests/unit/document-workspace.test.tsx
git commit -m "feat: reorganize PI workspace flow"
```

### Task 4: 应用工作区设计系统和响应式布局

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/components/document/document-line-editor.tsx`
- Modify: `src/components/document/product-picker.tsx`
- Test: `tests/e2e/workspace-responsive.spec.ts`

**Interfaces:**
- Defines semantic CSS tokens under `:root`
- Defines `.workspace-shell`, `.workspace-sidebar`, `.workspace-main`, `.workspace-grid`, `.workspace-section`, `.document-sheet`
- Preserves existing `.preview`, `.panel`, `.catalog-grid` compatibility on non-workspace routes

- [ ] **Step 1: Add responsive browser tests**

```ts
for (const width of [375, 768, 1024, 1440]) {
  await page.setViewportSize({ width, height:900 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
}
```

Also assert that desktop shows the sidebar and sticky preview, while 375px shows the mobile header and preview after the form.

- [ ] **Step 2: Verify responsive tests fail**

Run: `npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts`

Expected: FAIL on missing workspace selectors or horizontal overflow.

- [ ] **Step 3: Add semantic tokens and desktop layout**

```css
:root {
  --workspace-primary:#1e3a5f;
  --workspace-accent:#059669;
  --workspace-bg:#f8fafc;
  --workspace-text:#0f172a;
  --workspace-muted:#64748b;
  --workspace-border:#e4e7eb;
  --workspace-danger:#dc2626;
  --workspace-radius:12px;
  --workspace-focus:0 0 0 3px rgb(5 150 105 / 22%);
}
.workspace-shell{min-height:100dvh;display:grid;grid-template-columns:224px minmax(0,1fr);background:var(--workspace-bg)}
.workspace-grid{display:grid;grid-template-columns:minmax(560px,1fr) minmax(390px,.72fr);gap:20px;align-items:start}
.document-sheet{position:sticky;top:20px;background:#fff;box-shadow:0 16px 40px rgb(15 23 42 / 9%)}
button,input,select,textarea{min-height:44px}
:focus-visible{outline:0;box-shadow:var(--workspace-focus)}
```

- [ ] **Step 4: Add mobile and reduced-motion rules**

```css
@media(max-width:1024px){.workspace-shell{grid-template-columns:1fr}.workspace-sidebar{display:none}.workspace-grid{grid-template-columns:1fr}.document-sheet{position:static}}
@media(max-width:600px){.workspace-content{padding:16px}.form-grid{grid-template-columns:1fr}.line-edit{display:grid;grid-template-columns:72px 1fr}.workspace-actions{position:sticky;bottom:0}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;transition-duration:.01ms!important;animation-duration:.01ms!important}}
```

- [ ] **Step 5: Run responsive E2E, lint and typecheck**

Run: `npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts && npm.cmd run lint && npm.cmd run typecheck`

Expected: PASS at all four widths with no horizontal overflow.

- [ ] **Step 6: Commit**

```bash
git add src/app/globals.css src/components/document/document-line-editor.tsx src/components/document/product-picker.tsx tests/e2e/workspace-responsive.spec.ts
git commit -m "feat: style responsive AI workspace"
```

### Task 5: 完成公司切换、共享产品和正式 PI 验收

**Files:**
- Modify: `tests/helpers/seed-e2e.ts`
- Modify: `tests/e2e/multi-company.spec.ts`
- Create: `tests/e2e/ai-workspace.spec.ts`
- Modify: `docs/acceptance/product-catalog-import.md`

**Interfaces:**
- Exercises production-facing URLs `/`, `/documents`, `/settings/products`
- Verifies both company choices see the same `A-001` and `C-016` products

- [ ] **Step 1: Seed deterministic Viwan and Panvetor fixtures**

Call `ensureWorkspaceCompanies()` after existing settings/product seed data. Complete Viwan with valid seller/payment/bank data and leave Panvetor incomplete.

- [ ] **Step 2: Add the complete workspace journey**

```ts
await page.goto("/");
await expect(page.getByRole("heading", { name:"创建新的 PI" })).toBeVisible();
await page.getByLabel("客户公司").fill("Buyer Ltd.");
await page.getByLabel("地址", { exact:true }).fill("London");
await page.getByRole("button", { name:"从产品库选择" }).click();
await page.getByPlaceholder("搜索产品代码或名称").fill("A-001");
await page.getByRole("button", { name:"A-001 Baseball Cap A-001" }).click();
await expect(page.getByRole("row", { name:/A-001 Baseball Cap A-001/ })).toBeVisible();
```

- [ ] **Step 3: Add company and shared-catalog assertions**

Switch from Viwan to Panvetor, assert `A-001` remains searchable, “公司资料待完善” appears, “保存草稿” is enabled, and “生成正式 PI” is disabled.

- [ ] **Step 4: Run the full local quality gate**

Run:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
$env:HAT_CATALOG_PDF='C:\Users\yaoyi\Desktop\台尼\帽子(1).pdf'; npm.cmd run test:e2e
```

Expected: all Vitest files, lint, typecheck, production build and all Playwright flows PASS; real catalog remains 88/88.

- [ ] **Step 5: Commit acceptance coverage**

```bash
git add tests/helpers/seed-e2e.ts tests/e2e/multi-company.spec.ts tests/e2e/ai-workspace.spec.ts docs/acceptance/product-catalog-import.md
git commit -m "test: verify AI workspace journey"
```

### Task 6: 安全部署与线上验证

**Files:**
- Modify: `docs/acceptance/product-catalog-import.md`

**Interfaces:**
- Production URL: `http://8.210.231.118`
- App container: `quotation-pi-app`
- Data directory: `/opt/quotation-pi/deploy/data`

- [ ] **Step 1: Create and verify a timestamped production backup**

Run on ECS:

```bash
mkdir -p /opt/quotation-pi/backups
tar -czf /opt/quotation-pi/backups/pre-workspace-$(date +%Y%m%d%H%M%S).tar.gz -C /opt/quotation-pi/deploy data
```

Expected: a non-empty archive exists before code extraction or container rebuild.

- [ ] **Step 2: Upload the exact verified commit and rebuild only the app service**

Run: `docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app`

Expected: `quotation-pi-app` becomes healthy; unrelated Directus/Postgres services are untouched.

- [ ] **Step 3: Run production smoke checks**

Verify authenticated `/health` and `/` return HTTP 200. In the browser confirm the title “维万AI超级助手”, Viwan/Panvetor switcher, customer-first layout, A-001/C-016 shared selection, images, save draft and live preview.

- [ ] **Step 4: Verify production data preservation**

Query SQLite for 88 active catalog products from `帽子(1).pdf`, confirm 88 product images, preserve historical documents, and confirm exactly one Viwan and one Panvetor preset.

- [ ] **Step 5: Record final evidence and commit**

Update the acceptance document with deployment time, backup path, HTTP results, product/company counts and browser smoke outcome, then commit:

```bash
git add docs/acceptance/product-catalog-import.md
git commit -m "docs: record AI workspace deployment"
```
