# Fast PDF Image Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make exported PI detail pages show a fast first-page image derived from the final PDF, load the full PDF only on demand, and cache immutable version files.

**Architecture:** A focused PDF.js service renders the first page to PNG. New exports save the PNG beside PDF/XLSX, while a preview route lazily backfills old versions; the client component renders an image and version controls without creating a PDF iframe.

**Tech Stack:** Next.js 16, React 19, TypeScript 6, `pdfjs-dist`, `@napi-rs/canvas`, private filesystem storage, Vitest, Testing Library.

## Global Constraints

- Preview images must be rendered from the stored final PDF.
- Only page 1 is rendered.
- Export versions remain immutable.
- Existing database schema remains unchanged.
- Old versions must lazily generate and cache previews.
- Full PDF must not load during initial detail-page rendering.
- Preview/PDF/XLSX responses use private immutable caching and ETags.

---

### Task 1: First-page PDF renderer

**Files:**
- Create: `src/modules/documents/export/pdf-preview.ts`
- Create: `tests/unit/pdf-preview.test.ts`

**Interfaces:**
- Produces: `renderPdfFirstPagePreview(pdf: Buffer): Promise<Buffer>`.

- [ ] Write a failing test that renders a real PDF from `renderPdf`, verifies PNG signature bytes, nonzero dimensions through `sharp().metadata()`, and confirms one output buffer.
- [ ] Run `npm.cmd test -- tests/unit/pdf-preview.test.ts`; expect module-not-found failure.
- [ ] Implement PDF.js page 1 rendering at scale `1.5` using `createCanvas`, returning `canvas.toBuffer("image/png")`; destroy the PDF document in `finally`.
- [ ] Run the focused test; expect PASS.
- [ ] Commit with `git commit -m "feat: render first-page PDF previews"`.

### Task 2: Store new previews and lazily backfill old versions

**Files:**
- Modify: `src/modules/documents/export/service.ts`
- Create: `src/app/documents/[id]/versions/[version]/preview/route.ts`
- Modify: `tests/integration/export-concurrency.test.ts`
- Create: `tests/unit/document-preview-route.test.ts`

**Interfaces:**
- Produces:
  - `readVersionPreview(id: string, version: number): Promise<Buffer>`
  - stable preview key derived by replacing `.pdf` with `.preview.png`.

- [ ] Extend the export integration test to assert a new version saves/readable preview PNG and cleans it after simulated write failure.
- [ ] Run the integration test; expect failure because preview storage is absent.
- [ ] Generate the preview from the already-rendered PDF, save all three artifacts before marking READY, and include preview cleanup in reservations.
- [ ] Add route tests: cached preview read; missing preview invokes PDF rendering and stores the result; invalid version returns 400; missing version returns 404.
- [ ] Run route tests red, then implement lazy backfill in `readVersionPreview` and the preview route.
- [ ] Run focused integration and route tests; expect PASS.
- [ ] Commit with `git commit -m "feat: cache previews for document versions"`.

### Task 3: Immutable response caching

**Files:**
- Modify: `src/app/documents/[id]/versions/[version]/[format]/route.ts`
- Modify: `src/app/documents/[id]/versions/[version]/preview/route.ts`
- Modify: `tests/unit/document-version-route.test.ts`
- Modify: `tests/unit/document-preview-route.test.ts`

**Interfaces:**
- Produces shared response behavior:
  - `Cache-Control: private, max-age=31536000, immutable`
  - stable quoted `ETag`
  - exact `Content-Length`
  - `304` for matching `If-None-Match`.

- [ ] Add failing assertions for caching headers, byte length, and conditional 304 on PDF/XLSX/PNG.
- [ ] Run focused route tests; expect failures for missing headers.
- [ ] Add a small version-response helper if duplication exceeds one route; compute ETag from SHA-256 bytes and version identity.
- [ ] Run route tests; expect PASS.
- [ ] Commit with `git commit -m "perf: cache immutable document exports"`.

### Task 4: Image-first detail interface

**Files:**
- Modify: `src/components/document/document-pdf-preview.tsx`
- Modify: `src/app/globals.css`
- Modify: `tests/unit/document-pdf-preview.test.tsx`
- Modify: `tests/unit/document-detail-page.test.tsx`

**Interfaces:**
- Preview URL: `/documents/${id}/versions/${version}/preview`.
- Full PDF URL remains `/documents/${id}/versions/${version}/pdf?disposition=inline`.

- [ ] Replace current iframe expectations with failing tests for an `<img title="PI PDF 第一页预览">`, absence of iframe, version-synchronized URLs, and an image-error fallback.
- [ ] Run component/page tests; expect failure because the iframe is still rendered.
- [ ] Render the preview image inside a link opening the full PDF in a new window; keep download links and version buttons.
- [ ] Track image failure per selected version and show a fallback panel with “打开完整 PDF”.
- [ ] Update CSS for centered A4 image, responsive width, skeleton-colored background, and compact mobile controls.
- [ ] Run component/page tests; expect PASS.
- [ ] Commit with `git commit -m "perf: show image-first PI previews"`.

### Task 5: Verification and production deployment

**Files:**
- Modify: `docs/acceptance/quotation-pi-mvp.md`

**Interfaces:**
- Produces a verified release and rollback record.

- [ ] Run `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run build`; expect all exit 0.
- [ ] Push the feature branch and update PR #1.
- [ ] Create and verify a timestamped non-empty backup of `/opt/quotation-pi/deploy/data` and `deploy/.env`.
- [ ] Deploy an exact `git archive`, verify SHA-256, and rebuild only `quotation-pi-app`.
- [ ] Verify container health, `/health`, preserved product/document/version counts, target PI preview PNG headers, cache headers, and PDF fallback.
- [ ] Measure target PI detail HTML and preview-image transfer time from the server; record results.
- [ ] Append deployment evidence to the acceptance document, commit, and push.

## Self-Review

- Every design requirement maps to Tasks 1–5.
- Preview key derivation is consistent and requires no schema migration.
- Initial UI contains no PDF iframe.
- Historical versions are covered by lazy backfill.
- No placeholders or deferred decisions remain.
