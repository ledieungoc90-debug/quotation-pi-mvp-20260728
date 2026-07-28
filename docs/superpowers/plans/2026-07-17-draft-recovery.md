# PI Draft Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve every unsaved PI/quotation editor field across reloads and deployment-version errors, clear the local copy only after a confirmed server save, and replace the default English error page with a Chinese recovery action.

**Architecture:** Store the editor's existing server-shaped payload in versioned `localStorage` records keyed by `new` or `document:<id>`. Restore once after client mount, then debounce writes; change the save action to return an observable result so the client clears storage only after success. A route error boundary performs a full reload, after which the editor restores the local record.

**Tech Stack:** TypeScript 6, React 19, Next.js 16 Server Actions, browser `localStorage`, Vitest, Testing Library, Playwright.

## Global Constraints

- Local drafts remain in the current browser origin and make no external API request.
- New-document and existing-document drafts use separate keys.
- All editable business fields are restored as one snapshot; partial field merging is not allowed.
- Corrupt, unavailable, quota-exceeded, or schema-incompatible browser storage must not crash the editor.
- A local draft is deleted only after the server confirms a successful save.
- The recovery page never automatically loops or refreshes without a user action.
- No database schema, product catalog, company preset, customer, or export format changes.

---

### Task 1: Versioned local draft storage

**Files:**
- Create: `src/modules/documents/local-draft.ts`
- Create: `tests/unit/local-draft.test.ts`

**Interfaces:**
- Consumes: a server-shaped editor payload represented as `Record<string, unknown>`.
- Produces: `localDraftKey(documentId?: string): string`, `loadLocalDraft(storage, key): Record<string, unknown> | null`, `saveLocalDraft(storage, key, payload): boolean`, and `clearLocalDraft(storage, key): void`.

- [ ] **Step 1: Write failing storage tests**

Create an in-memory `Storage` implementation and test new/edit key isolation, versioned round-trip, invalid JSON, incompatible schema version, write failure, and removal:

```ts
import { describe, expect, it } from "vitest";
import {
  clearLocalDraft,
  loadLocalDraft,
  localDraftKey,
  saveLocalDraft,
} from "@/modules/documents/local-draft";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}

describe("local draft storage", () => {
  it("isolates new and existing documents", () => {
    expect(localDraftKey()).toBe("quotation-pi:draft:new");
    expect(localDraftKey("doc-1")).toBe("quotation-pi:draft:document:doc-1");
  });

  it("round-trips a versioned payload", () => {
    const storage = memoryStorage();
    expect(saveLocalDraft(storage, localDraftKey(), { buyer: { company: "Acme" } })).toBe(true);
    expect(loadLocalDraft(storage, localDraftKey())).toMatchObject({ buyer: { company: "Acme" } });
  });

  it("ignores corrupt and incompatible records", () => {
    const storage = memoryStorage();
    storage.setItem(localDraftKey(), "not-json");
    expect(loadLocalDraft(storage, localDraftKey())).toBeNull();
    storage.setItem(localDraftKey(), JSON.stringify({ version: 999, payload: {} }));
    expect(loadLocalDraft(storage, localDraftKey())).toBeNull();
  });

  it("does not throw when storage rejects writes", () => {
    const storage = memoryStorage();
    storage.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
    expect(saveLocalDraft(storage, localDraftKey(), {})).toBe(false);
  });

  it("removes only the requested draft", () => {
    const storage = memoryStorage();
    saveLocalDraft(storage, localDraftKey(), { type: "PI" });
    saveLocalDraft(storage, localDraftKey("doc-1"), { type: "QUOTATION" });
    clearLocalDraft(storage, localDraftKey());
    expect(loadLocalDraft(storage, localDraftKey())).toBeNull();
    expect(loadLocalDraft(storage, localDraftKey("doc-1"))).toMatchObject({ type: "QUOTATION" });
  });
});
```

- [ ] **Step 2: Run the tests and verify the red state**

Run: `npm.cmd test -- tests/unit/local-draft.test.ts`

Expected: FAIL because `@/modules/documents/local-draft` does not exist.

- [ ] **Step 3: Implement the minimal storage adapter**

```ts
const CURRENT_VERSION = 1;

type LocalDraftRecord = {
  version: number;
  updatedAt: string;
  payload: Record<string, unknown>;
};

export function localDraftKey(documentId?: string) {
  return documentId
    ? `quotation-pi:draft:document:${documentId}`
    : "quotation-pi:draft:new";
}

export function loadLocalDraft(storage: Storage, key: string) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const record = JSON.parse(raw) as LocalDraftRecord;
    if (
      record.version !== CURRENT_VERSION ||
      !record.payload ||
      typeof record.payload !== "object" ||
      Array.isArray(record.payload)
    ) return null;
    return record.payload;
  } catch {
    return null;
  }
}

export function saveLocalDraft(storage: Storage, key: string, payload: Record<string, unknown>) {
  try {
    storage.setItem(key, JSON.stringify({
      version: CURRENT_VERSION,
      updatedAt: new Date().toISOString(),
      payload,
    } satisfies LocalDraftRecord));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalDraft(storage: Storage, key: string) {
  try { storage.removeItem(key); } catch { /* non-blocking storage */ }
}
```

- [ ] **Step 4: Verify storage tests pass**

Run: `npm.cmd test -- tests/unit/local-draft.test.ts`

Expected: 5 tests PASS.

- [ ] **Step 5: Commit the storage module**

```powershell
git add src/modules/documents/local-draft.ts tests/unit/local-draft.test.ts
git commit -m "feat: add versioned local draft storage"
```

---

### Task 2: Restore all editor state and clear only after successful save

**Files:**
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/components/document/workspace-toolbar.tsx`
- Modify: `src/app/documents/actions.ts`
- Create: `tests/unit/document-local-draft.test.tsx`
- Modify: `tests/e2e/ai-workspace.spec.ts`

**Interfaces:**
- Consumes: Task 1's storage functions and the existing editor payload shape.
- Produces: `saveDraftAction(form: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string }>`; editor restore, autosave, pending, error, clear, and navigation behavior.

- [ ] **Step 1: Write failing editor restore tests**

Mock `next/navigation` and the server save action. Seed `localStorage` through `saveLocalDraft`, render `DocumentEditor`, and assert restored values and corrupt-storage fallback:

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentEditor } from "@/components/document/document-editor";
import { localDraftKey, saveLocalDraft } from "@/modules/documents/local-draft";

const push = vi.fn();
const companyBundles = [{
  company: { id: "company-1", company: "维万", address: "China", contact: "", phone: "123", email: "" },
  payments: [],
  banks: [],
  defaultPaymentId: null,
  defaultBankId: null,
}];
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/app/documents/actions", () => ({
  saveDraftAction: vi.fn(async () => ({ ok: true, id: "saved-1" })),
}));

describe("DocumentEditor local drafts", () => {
  beforeEach(() => { localStorage.clear(); push.mockClear(); });

  it("restores the complete matching new-document snapshot", async () => {
    saveLocalDraft(localStorage, localDraftKey(), {
      type: "PI",
      sourceCompanyId: "company-1",
      buyer: { company: "Acme", address: "Madrid", contact: "Ana", email: "", phone: "", country: "Spain", destination: "Madrid" },
      seller: { company: "维万", address: "China", contact: "", phone: "123", email: "" },
      lines: [{ productId: "p1", productCode: "A-001", description: "Cap", quantity: 3, unit: "PCS", unitPriceMinor: 1250 }],
      freightMinor: 500,
      otherFeesMinor: 0,
      discountMinor: 0,
      currency: "USD",
      tradeTerm: "EXW",
      paymentTerm: "T/T",
      paymentNote: "30% deposit",
      delivery: "10 days",
      notes: "Keep dry",
      validUntil: "2026-08-30",
      showBank: false,
      bank: null,
    });
    render(<DocumentEditor products={[]} settings={{}} companyBundles={companyBundles} customers={[]} />);
    await waitFor(() => expect(screen.getByLabelText("客户公司")).toHaveValue("Acme"));
    expect(screen.getByLabelText("目的地")).toHaveValue("Madrid");
    expect(screen.getByLabelText("贸易条款")).toHaveValue("EXW");
    expect(screen.getByText("A-001", { exact: false })).toBeTruthy();
  });

  it("renders server defaults when the stored record is corrupt", async () => {
    localStorage.setItem(localDraftKey(), "broken");
    render(<DocumentEditor products={[]} settings={{}} companyBundles={companyBundles} customers={[]} />);
    await waitFor(() => expect(screen.getByLabelText("贸易条款")).toHaveValue("EXW"));
  });
});
```

- [ ] **Step 2: Run the editor test and verify the red state**

Run: `npm.cmd test -- tests/unit/document-local-draft.test.tsx`

Expected: FAIL because the editor does not read local storage and the customer remains blank.

- [ ] **Step 3: Add one-shot restore and debounced autosave**

In `DocumentEditor`, import Task 1 functions and `useRouter`. Add `storageReady`, `storageWarning`, `saving`, and `saveError` state. Build the key with `localDraftKey(documentId)`. On mount, call `loadLocalDraft(window.localStorage, draftKey)` and apply every snapshot field through existing setters; convert restored lines with `price: formatMoney(line.unitPriceMinor)`. Set `storageReady` only after restoration.

Serialize the existing `payload` and write it after 250 ms only when `storageReady` is true:

```tsx
const serializedPayload = JSON.stringify(payload);

useEffect(() => {
  if (!storageReady) return;
  const timer = window.setTimeout(() => {
    const stored = saveLocalDraft(
      window.localStorage,
      draftKey,
      JSON.parse(serializedPayload),
    );
    setStorageWarning(stored ? "" : "浏览器暂存不可用，请尽快保存草稿");
  }, 250);
  return () => window.clearTimeout(timer);
}, [draftKey, serializedPayload, storageReady]);
```

Render the storage warning and save error with `role="status"` without blocking editing.

- [ ] **Step 4: Return an explicit server save result**

Remove `redirect` from `src/app/documents/actions.ts`. Preserve customer upsert, document save, and last-company persistence, but return a discriminated result:

```ts
export async function saveDraftAction(form: FormData) {
  try {
    const payload = JSON.parse(String(form.get("payload"))) as Omit<DocumentSnapshot, "number" | "totals">;
    upsertCustomer(payload.buyer);
    const id = String(form.get("documentId") ?? "") || undefined;
    const saved = saveDraft(payload, id);
    if (payload.sourceCompanyId) setLastUsedCompany(payload.sourceCompanyId);
    return { ok: true as const, id: saved.id };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "保存失败，请稍后重试",
    };
  }
}
```

- [ ] **Step 5: Clear only after success and navigate**

Replace the form's server `action` with an async client `onSubmit`. Prevent the default submission, set pending state, call `saveDraftAction(new FormData(event.currentTarget))`, and branch on the result:

```tsx
onSubmit={async (event) => {
  event.preventDefault();
  setSaving(true);
  setSaveError("");
  const result = await saveDraftAction(new FormData(event.currentTarget));
  setSaving(false);
  if (!result.ok) {
    setSaveError(result.error);
    return;
  }
  clearLocalDraft(window.localStorage, draftKey);
  setDirty(false);
  router.push(`/documents/${result.id}`);
}}
```

Pass `saving` to `WorkspaceToolbar`; disable the submit button while saving and display `正在保存…`.

- [ ] **Step 6: Verify editor restore tests pass**

Run: `npm.cmd test -- tests/unit/document-local-draft.test.tsx tests/unit/document-workspace.test.tsx tests/unit/customer-info-paste-ui.test.tsx`

Expected: all tests PASS.

- [ ] **Step 7: Add browser regression for reload recovery and successful cleanup**

Extend `tests/e2e/ai-workspace.spec.ts`:

```ts
test("restores every unsaved field after reload and clears it after save", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("单据类型").selectOption("PI");
  await page.getByLabel("客户公司").fill("Reload Buyer");
  await page.getByLabel("地址", { exact: true }).fill("Madrid");
  await selectSharedProduct(page, "A-001");
  await page.getByLabel("单价", { exact: true }).fill("12.50");
  await page.getByLabel("数量", { exact: true }).fill("3");
  await page.getByLabel("贸易条款").fill("EXW");
  await page.reload();
  await expect(page.getByLabel("客户公司")).toHaveValue("Reload Buyer");
  await expect(page.getByLabel("地址", { exact: true })).toHaveValue("Madrid");
  await expect(page.getByRole("row", { name: /A-001/ })).toBeVisible();
  await expect(page.getByLabel("单价", { exact: true })).toHaveValue("12.50");
  await expect(page.getByLabel("数量", { exact: true })).toHaveValue("3");
  await page.getByRole("button", { name: "保存草稿" }).click();
  await expect(page).toHaveURL(/\/documents\/[a-f0-9-]+$/);
  expect(await page.evaluate(() => localStorage.getItem("quotation-pi:draft:new"))).toBeNull();
});
```

- [ ] **Step 8: Run the focused browser regression**

Run: `npm.cmd run test:e2e`

Expected: the new reload recovery test and every other non-environment-skipped browser test PASS.

- [ ] **Step 9: Commit the editor recovery flow**

```powershell
git add src/components/document/document-editor.tsx src/components/document/workspace-toolbar.tsx src/app/documents/actions.ts tests/unit/document-local-draft.test.tsx tests/e2e/ai-workspace.spec.ts
git commit -m "feat: restore unsaved document drafts after reload"
```

---

### Task 3: Chinese application error recovery page

**Files:**
- Create: `src/app/error.tsx`
- Create: `tests/unit/app-error.test.tsx`

**Interfaces:**
- Consumes: Next.js route error boundary props `{ error: Error & { digest?: string }; reset: () => void }`.
- Produces: a Chinese error view with a `重新加载并恢复草稿` button that calls `window.location.reload()` exactly once per click.

- [ ] **Step 1: Write the failing error-page test**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AppError from "@/app/error";

describe("AppError", () => {
  it("explains recovery in Chinese and exposes a reload action", () => {
    render(<AppError error={new Error("RSC mismatch")} reset={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "页面需要重新加载" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "重新加载并恢复草稿" })).toBeTruthy();
    expect(screen.getByText("已填写内容会从本机草稿恢复", { exact: false })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run the test and verify the red state**

Run: `npm.cmd test -- tests/unit/app-error.test.tsx`

Expected: FAIL because `src/app/error.tsx` does not exist.

- [ ] **Step 3: Implement the minimal route error boundary**

```tsx
"use client";

export default function AppError({ error }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="app-error" role="alert">
      <section className="panel">
        <h1>页面需要重新加载</h1>
        <p>系统刚刚更新或连接暂时中断。已填写内容会从本机草稿恢复。</p>
        <button type="button" onClick={() => window.location.reload()}>
          重新加载并恢复草稿
        </button>
        {error.digest ? <small>错误编号：{error.digest}</small> : null}
      </section>
    </main>
  );
}
```

Add the required centered layout rules to `src/app/globals.css`, reusing the existing `.panel` and button styles:

```css
.app-error {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--workspace-bg);
}

.app-error .panel {
  width: min(100%, 520px);
  display: grid;
  gap: 16px;
  text-align: center;
}

.app-error small {
  color: var(--workspace-muted);
}
```

- [ ] **Step 4: Verify the error-page test passes**

Run: `npm.cmd test -- tests/unit/app-error.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit the error recovery page**

```powershell
git add src/app/error.tsx src/app/globals.css tests/unit/app-error.test.tsx
git commit -m "feat: add Chinese page recovery boundary"
```

---

### Task 4: Full verification, deployment, and production recovery smoke test

**Files:**
- Modify: `docs/acceptance/product-catalog-import.md`

**Interfaces:**
- Consumes: Tasks 1-3 and the existing Aliyun SSH alias `quotation-pi-aliyun`.
- Produces: pushed commits, a non-empty production backup, a healthy deployed app, preserved production counts, and recorded acceptance evidence.

- [ ] **Step 1: Run all local quality gates**

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:e2e
```

Expected: all Vitest tests pass; lint, typecheck, and build exit 0; every non-environment-skipped Playwright test passes.

- [ ] **Step 2: Push the verified feature branch**

```powershell
git push origin feature/quotation-pi-mvp
```

- [ ] **Step 3: Back up production data and deploy only the PI application**

Create a timestamped non-empty archive of `/opt/quotation-pi/deploy/data`. Upload a `git archive` of the verified commit, verify its SHA-256 on the server, extract it into `/opt/quotation-pi`, and run:

```bash
docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app
```

Do not restart or recreate Caddy, either Directus service, or either PostgreSQL service.

- [ ] **Step 4: Verify production health and preserved data**

Verify:

- `/health` returns HTTP 200 with `{"status":"ok"}`;
- `quotation-pi-app` is `running/healthy`;
- active products remain 88;
- company profiles remain 2;
- historical document count does not decrease from the pre-deployment value;
- unrelated containers retain their pre-deployment uptime.

- [ ] **Step 5: Run the production browser recovery smoke test**

In Chrome, fill a unique customer, address, product, quantity, and price without saving; reload the page; verify every value and the preview return. Then save the draft, verify navigation to its detail page, open a fresh new-document workspace, and verify the saved values are not restored.

Separately verify the deployed error-boundary chunk contains the Chinese copy `重新加载并恢复草稿`; the boundary itself is covered deterministically by the unit test because intentionally forcing an RSC deployment mismatch in production would be destructive.

- [ ] **Step 6: Record evidence, commit, and push**

Append the commit, backup path and size, test counts, health result, preserved data counts, container uptime evidence, reload recovery result, successful-clear result, and Chinese error-boundary result to `docs/acceptance/product-catalog-import.md`.

```powershell
git add docs/acceptance/product-catalog-import.md
git commit -m "docs: record draft recovery deployment"
git push origin feature/quotation-pi-mvp
```
