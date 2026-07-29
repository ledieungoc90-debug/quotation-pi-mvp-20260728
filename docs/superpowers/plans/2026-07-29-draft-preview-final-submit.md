# PI Draft Preview and Final Submit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a non-final PI preview flow that assigns the official number, creates immutable files, and syncs Feishu only after explicit confirmation.

**Architecture:** New drafts receive an internal unique placeholder number. Dedicated no-store preview routes render directly from the saved snapshot, while a final-submit service atomically promotes a draft to an official number before using the existing version export pipeline. Exported preview storage and browser URLs are versioned to invalidate blank historical PNGs.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, SQLite/better-sqlite3, React PDF, PDF.js, `@napi-rs/canvas`, Sharp, Vitest.

## Global Constraints

- Preview must not consume an official PI number.
- Preview and draft saving must not sync Feishu.
- Final confirmation is idempotent and preserves official numbers on later revisions.
- Preview pixels must be tested for visible non-white content.
- Existing exported files remain immutable.

---

### Task 1: Fix visible PDF preview rendering and invalidate blank caches

**Files:**
- Modify: `tests/unit/pdf-preview.test.ts`
- Modify: `src/modules/documents/export/pdf-preview.ts`
- Modify: `src/modules/documents/export/service.ts`
- Modify: `src/app/documents/[id]/page.tsx`
- Test: `tests/unit/pdf-preview.test.ts`
- Test: `tests/unit/document-pdf-preview.test.tsx`

**Interfaces:**
- Consumes: `renderPdfFirstPagePreview(pdf: Buffer): Promise<Buffer>`
- Produces: visible PNG bytes and `EXPORTED_PREVIEW_REVISION = 2`

- [ ] **Step 1: Write a failing pixel-content assertion**

Use `sharp(preview).stats()` and assert at least one RGB channel has `min < 245`.

- [ ] **Step 2: Verify the test fails**

Run: `npm test -- tests/unit/pdf-preview.test.ts`
Expected: FAIL because the current PNG is entirely white.

- [ ] **Step 3: Render with the PDF.js canvas contract**

Pass `canvas` and `viewport` to `page.render`; remove `canvasContext`.

- [ ] **Step 4: Version exported preview storage and URL**

Introduce revision `2`, derive `.preview-v2.png`, and append `?rev=2` to the detail-page image URL.

- [ ] **Step 5: Verify focused tests**

Run: `npm test -- tests/unit/pdf-preview.test.ts tests/unit/document-pdf-preview.test.tsx`
Expected: PASS.

### Task 2: Introduce internal draft numbers and formal promotion

**Files:**
- Modify: `tests/unit/document-numbering.test.ts`
- Modify: `tests/integration/database.test.ts`
- Modify: `src/modules/documents/service.ts`

**Interfaces:**
- Produces: `isInternalDraftNumber(number: string): boolean`
- Produces: `promoteDocumentNumber(id: string): { number: string; snapshot: DocumentSnapshot; promoted: boolean }`

- [ ] **Step 1: Add failing tests**

Cover a new PI receiving `DRAFT-<uuid>`, repeat saves preserving it, promotion assigning `PI-YYYYMMDD-NNNN`, and existing official PI promotion returning `promoted: false`.

- [ ] **Step 2: Verify the tests fail**

Run: `npm test -- tests/unit/document-numbering.test.ts tests/integration/database.test.ts`
Expected: FAIL because new drafts currently consume official numbers.

- [ ] **Step 3: Implement placeholder numbering and transactional promotion**

Generate internal numbers for new PI drafts and update both the document row and serialized snapshot inside one SQLite transaction.

- [ ] **Step 4: Verify focused tests**

Run the command from Step 2.
Expected: PASS.

### Task 3: Remove draft-time Feishu synchronization

**Files:**
- Modify: `tests/unit/feishu-order-sync.test.ts`
- Modify: `src/app/documents/actions.ts`

**Interfaces:**
- Consumes: `saveDraft(...)`
- Produces: `saveDraftAction` that only persists locally and updates last-used company

- [ ] **Step 1: Add a failing action test**

Assert that saving a draft does not call `syncConfiguredDocumentToFeishu`.

- [ ] **Step 2: Verify the test fails**

Run: `npm test -- tests/unit/feishu-order-sync.test.ts`
Expected: FAIL because the action currently syncs with state `draft`.

- [ ] **Step 3: Remove draft synchronization**

Delete the sync call and `syncWarning` handling from `saveDraftAction`.

- [ ] **Step 4: Verify the focused test**

Run the command from Step 2.
Expected: PASS.

### Task 4: Add no-store draft preview services and routes

**Files:**
- Create: `src/modules/documents/preview/service.ts`
- Create: `src/app/documents/[id]/preview/image/route.ts`
- Create: `src/app/documents/[id]/preview/pdf/route.ts`
- Modify: `src/modules/documents/export/pdf.tsx`
- Create: `tests/unit/draft-preview-route.test.ts`

**Interfaces:**
- Produces: `renderDraftPdf(id: string): Promise<Buffer>`
- Produces: `renderDraftPreview(id: string): Promise<Buffer>`

- [ ] **Step 1: Add failing route and display-number tests**

Assert draft routes return PDF/PNG with `Cache-Control: private, no-store`, missing documents return 404, and internal numbers render as `DRAFT`.

- [ ] **Step 2: Verify the tests fail**

Run: `npm test -- tests/unit/draft-preview-route.test.ts`
Expected: FAIL because the routes and service do not exist.

- [ ] **Step 3: Implement draft rendering**

Load the saved snapshot, replace only an internal number with display value `DRAFT`, render PDF, and derive the PNG with the corrected renderer.

- [ ] **Step 4: Implement response routes**

Return typed PDF/PNG responses with no-store headers and explicit 404 handling.

- [ ] **Step 5: Verify focused tests**

Run the command from Step 2.
Expected: PASS.

### Task 5: Add idempotent final submission

**Files:**
- Create: `src/modules/documents/submit/service.ts`
- Create: `src/app/documents/[id]/submit/route.ts`
- Modify: `src/modules/documents/export/service.ts`
- Create: `tests/integration/document-submit.test.ts`

**Interfaces:**
- Produces: `submitDocument(id: string): Promise<{ number: string; version: number; feishuSynced: boolean; reused: boolean }>`

- [ ] **Step 1: Add failing submission tests**

Cover promotion before rendering, READY version creation, exported Feishu sync, repeated identical submission returning the same version, and an edited official PI creating the next version without renumbering.

- [ ] **Step 2: Verify the tests fail**

Run: `npm test -- tests/integration/document-submit.test.ts`
Expected: FAIL because final submission does not exist.

- [ ] **Step 3: Add snapshot-aware idempotency**

Before exporting, reuse the latest READY version when its snapshot JSON matches the current official snapshot; otherwise export the next version.

- [ ] **Step 4: Implement submission order**

Promote the number transactionally, export files, mark READY, then sync Feishu as `exported`.

- [ ] **Step 5: Implement POST route**

Return JSON success data, validation issues with 400, missing document with 404, and unexpected errors with 500.

- [ ] **Step 6: Verify focused tests**

Run the command from Step 2.
Expected: PASS.

### Task 6: Build preview confirmation UI and change editor flow

**Files:**
- Create: `src/app/documents/[id]/preview/page.tsx`
- Create: `src/components/document/submit-pi-button.tsx`
- Modify: `src/components/document/workspace-toolbar.tsx`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `src/app/globals.css`
- Modify: `tests/unit/document-workspace.test.tsx`
- Create: `tests/unit/draft-preview-page.test.tsx`

**Interfaces:**
- Consumes: draft preview routes and `POST /documents/:id/submit`
- Produces: “预览 PI”, “返回修改”, and “确认提交并生成正式 PI” interactions

- [ ] **Step 1: Add failing UI tests**

Assert the editor button reads “预览 PI”, preview intent does not call `/export`, navigation targets `/documents/:id/preview`, and the preview page exposes image, PDF, edit, and final-submit controls.

- [ ] **Step 2: Verify tests fail**

Run: `npm test -- tests/unit/document-workspace.test.tsx tests/unit/draft-preview-page.test.tsx`
Expected: FAIL because the old generate flow remains.

- [ ] **Step 3: Update editor submission**

Rename intent to `preview`, save the draft, clear local recovery state, and navigate directly to the preview page without exporting.

- [ ] **Step 4: Implement preview page**

Render the no-store image, full-PDF link, edit link, and client submit button.

- [ ] **Step 5: Implement confirmation behavior**

POST to `/submit`, prevent double clicks, show validation/sync errors, and navigate to the formal document detail page after success.

- [ ] **Step 6: Verify focused tests**

Run the command from Step 2.
Expected: PASS.

### Task 7: End-to-end regression and release verification

**Files:**
- Modify: `tests/e2e/mvp.spec.ts`
- Modify: `docs/superpowers/specs/2026-07-29-draft-preview-final-submit-design.md` only if verified behavior differs

- [ ] **Step 1: Add the failing E2E flow**

Create a PI, preview it, assert visible preview and no official number, return to edit, preview updated content, submit, assert official number and download links, and assert repeat submission does not add a version.

- [ ] **Step 2: Run the E2E test**

Run: `npm run test:e2e -- tests/e2e/mvp.spec.ts`
Expected before final fixes: FAIL at the first unmet acceptance condition.

- [ ] **Step 3: Resolve only failures within this design**

Adjust implementation without widening scope.

- [ ] **Step 4: Run full verification**

Run: `npm test`
Expected: all Vitest tests pass.

Run: `npm run typecheck`
Expected: exit 0.

Run: `npm run lint`
Expected: exit 0 with no errors.

Run: `npm run build`
Expected: exit 0.

- [ ] **Step 5: Review the final diff**

Run: `git diff --check` and `git status --short`.
Expected: no whitespace errors and only intended files changed.
