# Multi-Company Presets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add multiple selectable seller-company presets with company-bound payment terms and bank accounts, safe legacy-data migration, per-document overrides, and correct snapshot/export behavior.

**Architecture:** Introduce a normalized `company_profiles` table and bind payment/bank rows through `company_id`. A focused settings service owns profile selection, defaults, last-used state, and migration; the editor receives grouped presets and keeps editable seller/payment/bank values in local form state. Document snapshots remain the export authority, while formal export validates preset linkage metadata without rehydrating historical content.

**Tech Stack:** Next.js App Router, React 19, TypeScript, SQLite/better-sqlite3, Zod, Vitest, Playwright, ExcelJS, `@react-pdf/renderer`.

## Global Constraints

- One and only one active company may be the default when active companies exist.
- A payment term or bank account belongs to exactly one company profile.
- New documents prefer the last-used active company, then the active default company, then the first active company.
- Switching company must clear stale payment and bank identifiers before selecting the new company's defaults.
- Per-document edits never update presets.
- Saved and exported documents use immutable seller, payment, and bank snapshots.
- Existing single-company data must migrate without loss and become the default/last-used company.
- No accounts, per-user preferences, approval flow, or multi-tenant isolation are added.
- Follow TDD: every behavior change starts with a failing focused test.

---

## File and Module Map

```text
src/db/client.ts                              idempotent schema migration and legacy backfill
src/db/schema.ts                              Drizzle declarations for company profiles and bindings
src/modules/settings/company-schemas.ts       profile/payment/bank input validation
src/modules/settings/company-service.ts       profile CRUD, defaults, last-used selection, grouped presets
src/app/settings/companies/page.tsx            company preset list and create form
src/app/settings/companies/[id]/page.tsx       profile, payment and bank maintenance
src/app/settings/companies/actions.ts          server actions for company-scoped settings
src/modules/documents/types.ts                 source company and preset linkage metadata
src/modules/documents/validation.ts            company/bank consistency validation
src/components/document/company-fields.tsx     seller-company selector and editable seller fields
src/components/document/payment-bank-fields.tsx scoped presets and editable snapshot fields
src/components/document/document-editor.tsx    composition and company-switch state transition
tests/integration/company-presets.test.ts       persistence, defaults, isolation and migration
tests/integration/document-service.test.ts      override/snapshot invariance
tests/unit/document-validation.test.ts          bank mismatch export blocking
tests/e2e/multi-company.spec.ts                 end-to-end selection and export behavior
```

---

### Task 1: Schema migration and legacy backfill

**Files:**
- Modify: `src/db/client.ts`
- Modify: `src/db/schema.ts`
- Create: `tests/integration/company-presets.test.ts`

**Interfaces:**
- Produces tables `company_profiles(id, internal_name, company, address, contact, phone, email, logo_key, is_default, active, created_at, updated_at)` and `app_preferences(key, value, updated_at)`.
- Adds nullable `company_id` to `payment_terms` and `bank_accounts`, then backfills it before application use.

- [ ] **Step 1: Write the failing migration test**

Create a disposable legacy database containing `company_settings`, one payment term, and one bank account; call `migrate()` and assert:

```ts
const profiles = sqlite.prepare("SELECT * FROM company_profiles").all() as any[];
expect(profiles).toHaveLength(1);
expect(profiles[0]).toMatchObject({ is_default: 1, active: 1 });
expect(sqlite.prepare("SELECT company_id FROM payment_terms").get()).toMatchObject({ company_id: profiles[0].id });
expect(sqlite.prepare("SELECT value FROM app_preferences WHERE key='last_company_id'").get()).toMatchObject({ value: profiles[0].id });
```

- [ ] **Step 2: Run the migration test and confirm failure**

Run: `npm.cmd run test:integration -- tests/integration/company-presets.test.ts`

Expected: FAIL because `company_profiles` and `app_preferences` do not exist.

- [ ] **Step 3: Implement idempotent migration**

In `migrate()`, create the two tables, inspect `PRAGMA table_info(payment_terms)` and `PRAGMA table_info(bank_accounts)`, and execute `ALTER TABLE ... ADD COLUMN company_id TEXT` only when absent. In one transaction, copy the legacy `company_settings` row into a profile when no profile exists, set it active/default, backfill every null `company_id`, and set `last_company_id`.

- [ ] **Step 4: Verify fresh, legacy, and repeated migration**

Add assertions that two consecutive `migrate()` calls do not duplicate the profile and that a fresh empty database creates no fake company.

Run: `npm.cmd run test:integration -- tests/integration/company-presets.test.ts`

Expected: PASS for legacy backfill, empty database, and idempotency.

- [ ] **Step 5: Commit**

```powershell
git add src/db/client.ts src/db/schema.ts tests/integration/company-presets.test.ts
git commit -m "feat: migrate multi-company preset storage"
```

---

### Task 2: Company profile domain service

**Files:**
- Create: `src/modules/settings/company-schemas.ts`
- Create: `src/modules/settings/company-service.ts`
- Modify: `src/modules/settings/service.ts`
- Modify: `tests/integration/company-presets.test.ts`

**Interfaces:**
- Produces `saveCompanyProfile(input, id?)`, `setDefaultCompany(id)`, `setCompanyActive(id, active)`, `setLastUsedCompany(id)`, `getPreferredCompany()`, and `getCompanyPresetBundle(id)`.
- `getCompanyPresetBundle(id)` returns `{ company, payments, banks, defaultPaymentId, defaultBankId }` with active scoped rows only.

- [ ] **Step 1: Write failing service tests**

```ts
const a = saveCompanyProfile(profileA);
const b = saveCompanyProfile(profileB);
setDefaultCompany(a);
setLastUsedCompany(b);
expect(getPreferredCompany()?.id).toBe(b);
setCompanyActive(b, false);
expect(getPreferredCompany()?.id).toBe(a);
```

Also assert that attempting to deactivate the sole default while another active profile exists throws `请先设置新的默认公司`.

- [ ] **Step 2: Run tests and confirm failure**

Run: `npm.cmd run test:integration -- tests/integration/company-presets.test.ts`

Expected: FAIL because the profile service does not exist.

- [ ] **Step 3: Implement validated transactional services**

Use Zod to require internal name, company, address, and phone; normalize email and optional fields. Wrap `setDefaultCompany` in a SQLite immediate transaction that clears `is_default` before setting the selected active profile. Validate all referenced profile IDs and preserve disabled rows for history.

- [ ] **Step 4: Implement company-scoped payment and bank services**

Change `savePayment` and `saveBank` inputs to require `companyId`. Reject missing/inactive companies. Add `setPaymentActive` and `setBankActive`; prevent disabling the selected company default until another default is assigned.

- [ ] **Step 5: Verify isolation and fallback**

Create two payments and two banks across two companies. Assert each bundle contains only its own rows and that `getPreferredCompany()` follows last-used → default → first-active order.

Run: `npm.cmd run test:integration -- tests/integration/company-presets.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/settings tests/integration/company-presets.test.ts
git commit -m "feat: add company preset domain services"
```

---

### Task 3: Company-scoped settings interface

**Files:**
- Create: `src/app/settings/companies/page.tsx`
- Create: `src/app/settings/companies/[id]/page.tsx`
- Create: `src/app/settings/companies/actions.ts`
- Modify: `src/app/settings/page.tsx`
- Create: `tests/e2e/multi-company.spec.ts`

**Interfaces:**
- Consumes Task 2 services.
- Produces browser workflows for company create/edit/default/active status and scoped payment/bank maintenance.

- [ ] **Step 1: Write failing browser test**

```ts
test("maintains isolated company presets", async ({ page }) => {
  await page.goto("/settings/companies");
  await createCompany(page, "Alpha", "Alpha Trading Ltd.");
  await createCompany(page, "Beta", "Beta Export Ltd.");
  await page.getByRole("link", { name: /Alpha/ }).click();
  await addPayment(page, "Alpha T/T");
  await addBank(page, "Alpha USD");
  await expect(page.getByText("Beta USD")).toHaveCount(0);
});
```

- [ ] **Step 2: Run test and confirm failure**

Run: `npm.cmd run test:e2e -- tests/e2e/multi-company.spec.ts`

Expected: FAIL because `/settings/companies` does not exist.

- [ ] **Step 3: Build company list and actions**

Render active/default badges and actions for edit, set default, enable, and disable. Keep destructive physical deletion absent. Display server validation failures as readable Chinese messages without losing submitted fields.

- [ ] **Step 4: Build company detail page**

Provide fields for internal name, public heading, address, contact, phone, email, and Logo, followed by company-scoped payment and bank forms and default selectors. Reuse the existing private image storage rules for Logo uploads.

- [ ] **Step 5: Link the entry from simple settings**

Replace the old single-company editor and global payment/bank forms with a prominent “公司主体预设” card linking to the new list. Keep products and global document defaults on `/settings`.

- [ ] **Step 6: Verify settings workflow**

Run: `npm.cmd run test:e2e -- tests/e2e/multi-company.spec.ts`

Expected: PASS for create, edit, default, disable protection, and company isolation.

- [ ] **Step 7: Commit**

```powershell
git add src/app/settings tests/e2e/multi-company.spec.ts
git commit -m "feat: add multi-company settings interface"
```

---

### Task 4: Editor selection and per-document overrides

**Files:**
- Create: `src/components/document/company-fields.tsx`
- Create: `src/components/document/payment-bank-fields.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/app/documents/new/page.tsx`
- Modify: `src/app/documents/[id]/edit/page.tsx`
- Modify: `src/app/documents/actions.ts`
- Modify: `src/modules/documents/types.ts`
- Modify: `tests/e2e/multi-company.spec.ts`

**Interfaces:**
- Adds snapshot metadata `sourceCompanyId?: string`, `sourcePaymentId?: string`, and `sourceBankId?: string` while preserving actual seller/payment/bank snapshot fields.
- `DocumentEditor` receives `companyBundles` and `preferredCompanyId`.

- [ ] **Step 1: Write failing switch and override tests**

```ts
await page.goto("/documents/new");
await expect(page.getByLabel("开票/报价公司")).toHaveValue(alphaId);
await page.getByLabel("开票/报价公司").selectOption(betaId);
await expect(page.getByLabel("公司抬头")).toHaveValue("Beta Export Ltd.");
await expect(page.getByLabel("付款方式").locator("option")).toHaveText(["请选择", "Beta T/T"]);
await page.getByLabel("公司抬头").fill("Beta Export Ltd. - HK Branch");
await page.getByRole("button", { name: "保存草稿" }).click();
```

Then reload the Beta preset page and assert its public heading remains `Beta Export Ltd.`.

- [ ] **Step 2: Run test and confirm failure**

Run: `npm.cmd run test:e2e -- tests/e2e/multi-company.spec.ts`

Expected: FAIL because the editor has no company selector.

- [ ] **Step 3: Extract focused editor components**

Move seller fields into `company-fields.tsx` and payment/bank controls into `payment-bank-fields.tsx`. Keep totals and line-item state unchanged. Each component receives explicit values and callbacks; neither component writes presets.

- [ ] **Step 4: Implement deterministic company switch**

On company selection: replace seller fields, replace the payment list and bank list, select the new defaults, and clear identifiers from the old company before applying defaults. PI bank visibility remains off unless the user enables it.

- [ ] **Step 5: Save last-used state and snapshot metadata**

After `saveDraft` succeeds, call `setLastUsedCompany(sourceCompanyId)`. Editing an existing document initializes from its snapshot and does not replace seller data; it only uses the source company ID to constrain available preset choices.

- [ ] **Step 6: Verify manual overrides and history invariance**

Save an overridden heading/payment/bank value, change the presets, reopen the draft, and assert the draft retains the overridden values.

Run: `npm.cmd run test:e2e -- tests/e2e/multi-company.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add src/components/document src/app/documents src/modules/documents/types.ts tests/e2e/multi-company.spec.ts
git commit -m "feat: select and override company presets in documents"
```

---

### Task 5: Export validation and immutable snapshots

**Files:**
- Modify: `src/modules/documents/validation.ts`
- Modify: `src/modules/documents/service.ts`
- Modify: `src/modules/documents/export/service.ts`
- Modify: `tests/unit/document-validation.test.ts`
- Modify: `tests/integration/document-service.test.ts`
- Modify: `tests/integration/export-service.test.ts`

**Interfaces:**
- Produces `validatePresetLinkage(snapshot, activeBundle): ValidationIssue[]`.
- Formal export validates IDs when present, then renders only immutable snapshot values.

- [ ] **Step 1: Write failing bank mismatch test**

```ts
const issues = validatePresetLinkage(
  { ...piSnapshot, sourceCompanyId: alphaId, sourceBankId: betaBankId },
  alphaBundle,
);
expect(issues).toContainEqual({ field:"bank", message:"所选银行账户不属于当前公司" });
```

- [ ] **Step 2: Run test and confirm failure**

Run: `npm.cmd test -- tests/unit/document-validation.test.ts`

Expected: FAIL because linkage validation does not exist.

- [ ] **Step 3: Implement validation without breaking history**

For new/current drafts with source IDs, reject cross-company payment or bank IDs. For legacy snapshots without source IDs, preserve existing validation behavior. Do not require the current preset to remain active when downloading an already exported immutable version.

- [ ] **Step 4: Verify snapshot invariance**

Create and export an Alpha document, edit Alpha presets, and assert the stored snapshot and version bytes are unchanged. Export a Beta document and assert its Excel/PDF contain Beta but not Alpha company data.

Run: `npm.cmd run test:integration -- tests/integration/document-service.test.ts tests/integration/export-service.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/documents tests/unit/document-validation.test.ts tests/integration
git commit -m "feat: validate company-bound document presets"
```

---

### Task 6: Full regression and handoff

**Files:**
- Modify: `README.md`
- Modify: `docs/acceptance/quotation-pi-mvp.md`
- Modify: `tests/e2e/multi-company.spec.ts`

**Interfaces:**
- Produces repeatable multi-company acceptance evidence and operator instructions.

- [ ] **Step 1: Complete acceptance coverage**

Extend `multi-company.spec.ts` to cover: initial default, global last-used selection, disabled last-used fallback, company switch isolation, PI default bank, manual override non-persistence, and two-company Excel/PDF output.

- [ ] **Step 2: Run all automated checks**

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:integration
npm.cmd run test:e2e
npm.cmd run build
```

Expected: every command exits 0 with no skipped multi-company acceptance test.

- [ ] **Step 3: Perform database migration rehearsal**

Back up a copy of the current application database, run the new migration, and verify the old company, payment terms, banks, documents, and version counts match before/after. Record the exact counts in the acceptance document.

- [ ] **Step 4: Perform two-company document acceptance**

Generate one quotation under Company A and one PI under Company B. Verify page preview, Excel, and PDF show only the chosen company, correct bound payment, and correct optional bank. Record filenames and pass/fail results.

- [ ] **Step 5: Update operator documentation**

Document company creation, default selection, scoped bank/payment maintenance, shared last-used behavior, safe disabling, and legacy migration. State that no-login MVP preferences are global.

- [ ] **Step 6: Final verification and commit**

Run the six commands from Step 2 again after documentation and acceptance changes.

```powershell
git add README.md docs/acceptance tests/e2e/multi-company.spec.ts
git commit -m "test: complete multi-company preset acceptance"
```
