# PI Final PDF Detail Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the summary-only PI detail card with an embedded preview of the exact latest exported PDF, while preserving full-form editing and immutable export versions.

**Architecture:** The detail page will select the newest ready export version and pass it to a focused client-side `DocumentPdfPreview` component. The existing version-file route will serve the same stored PDF with either inline or attachment disposition, so preview and download can never diverge; editing remains in the existing editor and a new export creates a new immutable version.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 6, Vitest, Testing Library, Playwright, existing private file storage.

## Global Constraints

- The embedded preview and downloaded PDF must read the same immutable stored version file.
- Historical versions must never be overwritten or deleted.
- Editing must reuse `/documents/[id]/edit`; the PDF surface itself remains read-only.
- `?disposition=inline` applies only to PDF; XLSX remains an attachment.
- A document with no ready export version must not request a PDF.
- Existing export, copy-as-new, Feishu synchronization, and download behavior must remain intact.
- The UI must retain a usable fallback link when the browser cannot embed a PDF.

---

## File Structure

- Create `src/components/document/document-pdf-preview.tsx`: version selection, embedded PDF frame, and fallback links.
- Modify `src/app/documents/[id]/versions/[version]/[format]/route.ts`: safe inline/attachment response selection.
- Modify `src/app/documents/[id]/page.tsx`: detail-page composition, status, actions, empty state, and version data.
- Modify `src/components/document/export-button.tsx`: optional completion callback/navigation refresh contract if needed by the preview.
- Modify `src/app/globals.css`: responsive detail and A4-preview layout.
- Create `tests/unit/document-version-route.test.ts`: response header and invalid-version coverage.
- Create `tests/unit/document-pdf-preview.test.tsx`: latest-version default, switching, and fallback coverage.
- Create `tests/unit/document-detail-page.test.tsx`: exported and never-exported page states.
- Modify `tests/e2e/ai-workspace.spec.ts`: edit, export, refresh, and latest-preview journey.
- Modify `tests/e2e/workspace-responsive.spec.ts`: narrow-screen overflow and control accessibility.

### Task 1: Safe inline PDF response

**Files:**
- Modify: `src/app/documents/[id]/versions/[version]/[format]/route.ts`
- Create: `tests/unit/document-version-route.test.ts`

**Interfaces:**
- Consumes: `readVersionFile(id, version, format)`.
- Produces: `GET(request, context)` returning PDF as `inline` only when `format === "pdf"` and `disposition=inline`; otherwise returning an attachment.

- [ ] **Step 1: Write failing route tests**

Mock `readVersionFile` before importing the route, then cover inline PDF, default PDF download, XLSX, and invalid versions:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const readVersionFile = vi.fn();
vi.mock("@/modules/documents/export/service", () => ({ readVersionFile }));

describe("document version route", () => {
  beforeEach(() => readVersionFile.mockResolvedValue(Buffer.from("file")));

  it("serves the stored PDF inline for preview", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/2/pdf?disposition=inline"),
      { params: Promise.resolve({ id: "d1", version: "2", format: "pdf" }) },
    );
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("inline;");
    expect(readVersionFile).toHaveBeenCalledWith("d1", 2, "pdf");
  });

  it("keeps ordinary PDF and XLSX requests as downloads", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const pdf = await GET(
      new Request("http://localhost/documents/d1/versions/2/pdf"),
      { params: Promise.resolve({ id: "d1", version: "2", format: "pdf" }) },
    );
    const xlsx = await GET(
      new Request("http://localhost/documents/d1/versions/2/xlsx?disposition=inline"),
      { params: Promise.resolve({ id: "d1", version: "2", format: "xlsx" }) },
    );
    expect(pdf.headers.get("content-disposition")).toContain("attachment;");
    expect(xlsx.headers.get("content-disposition")).toContain("attachment;");
  });

  it("rejects malformed versions before reading storage", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/nope/pdf"),
      { params: Promise.resolve({ id: "d1", version: "nope", format: "pdf" }) },
    );
    expect(response.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run the focused test and verify red state**

Run: `npm.cmd test -- tests/unit/document-version-route.test.ts`

Expected: FAIL because inline PDF still returns `attachment` and malformed versions reach the storage service.

- [ ] **Step 3: Implement disposition and version validation**

Format the route and implement the exact decision:

```ts
const versionNumber = Number(version);
if (!Number.isInteger(versionNumber) || versionNumber < 1) {
  return new NextResponse("Invalid version", { status: 400 });
}
const url = new URL(request.url);
const inline = format === "pdf" && url.searchParams.get("disposition") === "inline";
const disposition = inline ? "inline" : "attachment";

return new NextResponse(new Uint8Array(bytes), {
  headers: {
    "Content-Type":
      format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition":
      `${disposition}; filename="document-v${versionNumber}.${format}"`,
    "X-Content-Type-Options": "nosniff",
  },
});
```

Keep the current format allowlist and 404 behavior for missing ready files.

- [ ] **Step 4: Run the focused test**

Run: `npm.cmd test -- tests/unit/document-version-route.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/documents/[id]/versions/[version]/[format]/route.ts" tests/unit/document-version-route.test.ts
git commit -m "feat: serve exported PDFs inline for preview"
```

### Task 2: Version-aware PDF preview component

**Files:**
- Create: `src/components/document/document-pdf-preview.tsx`
- Create: `tests/unit/document-pdf-preview.test.tsx`

**Interfaces:**
- Consumes:

```ts
export type DocumentExportVersion = {
  version: number;
  createdAt: string;
};

type DocumentPdfPreviewProps = {
  documentId: string;
  versions: DocumentExportVersion[];
};
```

- Produces: a client component that defaults to `versions[0]`, switches versions locally, and uses `/documents/${documentId}/versions/${version}/pdf?disposition=inline` as the preview source.

- [ ] **Step 1: Write failing component tests**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DocumentPdfPreview } from "@/components/document/document-pdf-preview";

const versions = [
  { version: 3, createdAt: "2026-07-29T09:00:00.000Z" },
  { version: 2, createdAt: "2026-07-29T08:00:00.000Z" },
];

describe("DocumentPdfPreview", () => {
  it("previews the newest supplied version and exposes exact downloads", () => {
    render(<DocumentPdfPreview documentId="d1" versions={versions} />);
    expect(screen.getByTitle("PI PDF 预览")).toHaveAttribute(
      "src",
      "/documents/d1/versions/3/pdf?disposition=inline",
    );
    expect(screen.getByRole("link", { name: "下载 PDF" })).toHaveAttribute(
      "href",
      "/documents/d1/versions/3/pdf",
    );
  });

  it("switches preview and both downloads to a historical version", () => {
    render(<DocumentPdfPreview documentId="d1" versions={versions} />);
    fireEvent.click(screen.getByRole("button", { name: /版本 2/ }));
    expect(screen.getByTitle("PI PDF 预览")).toHaveAttribute(
      "src",
      "/documents/d1/versions/2/pdf?disposition=inline",
    );
    expect(screen.getByRole("link", { name: "下载 Excel" })).toHaveAttribute(
      "href",
      "/documents/d1/versions/2/xlsx",
    );
  });
});
```

- [ ] **Step 2: Run the focused test and verify red state**

Run: `npm.cmd test -- tests/unit/document-pdf-preview.test.tsx`

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement the preview component**

Use `useState(versions[0]?.version)`. Render:

```tsx
<section className="document-preview-section" aria-labelledby="pdf-preview-heading">
  <div className="document-preview-toolbar">
    <h2 id="pdf-preview-heading">最终 PDF 预览</h2>
    <div className="document-preview-downloads">
      <a href={pdfDownloadUrl}>下载 PDF</a>
      <a href={xlsxDownloadUrl}>下载 Excel</a>
      <a href={pdfPreviewUrl} target="_blank" rel="noreferrer">在新窗口预览</a>
    </div>
  </div>
  <iframe
    className="document-pdf-frame"
    title="PI PDF 预览"
    src={pdfPreviewUrl}
  />
  <p className="document-preview-fallback">
    如果浏览器没有显示 PDF，请
    <a href={pdfPreviewUrl} target="_blank" rel="noreferrer">在新窗口预览</a>
    或<a href={pdfDownloadUrl}>下载 PDF</a>。
  </p>
</section>
```

Render one button per supplied version. Give the selected version `aria-pressed="true"` and text `版本 N · formatted date`. Do not sort inside the component; the server service already supplies newest-first order.

- [ ] **Step 4: Run the focused test**

Run: `npm.cmd test -- tests/unit/document-pdf-preview.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/document/document-pdf-preview.tsx tests/unit/document-pdf-preview.test.tsx
git commit -m "feat: add versioned PDF preview component"
```

### Task 3: Rebuild the document detail page around the final PDF

**Files:**
- Modify: `src/app/documents/[id]/page.tsx`
- Create: `tests/unit/document-detail-page.test.tsx`

**Interfaces:**
- Consumes: `getDocument(id)`, `listVersions(id)`, `DocumentPdfPreview`, `ExportButton`, and `copyDocumentAction`.
- Produces: an exported-document state with latest PDF preview and a never-exported empty state without an iframe.

- [ ] **Step 1: Write failing page-state tests**

Mock the service functions and render the async page result:

```tsx
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getDocument = vi.fn();
const listVersions = vi.fn();
vi.mock("@/modules/documents/service", () => ({ getDocument }));
vi.mock("@/modules/documents/export/service", () => ({ listVersions }));

describe("document detail page", () => {
  beforeEach(() => {
    getDocument.mockReturnValue({
      id: "d1",
      status: "EXPORTED",
      snapshot: {
        number: "PI-20260729-0001",
        type: "PI",
        buyer: { company: "Buyer" },
        currency: "USD",
        totals: { totalMinor: 400 },
      },
    });
  });

  it("shows edit action and final PDF preview for exported documents", async () => {
    listVersions.mockReturnValue([
      { version: 2, created_at: "2026-07-29T09:00:00.000Z" },
    ]);
    const { default: DocumentPage } = await import("@/app/documents/[id]/page");
    render(await DocumentPage({ params: Promise.resolve({ id: "d1" }) }));
    expect(screen.getByRole("link", { name: "编辑 PI" })).toHaveAttribute(
      "href",
      "/documents/d1/edit",
    );
    expect(screen.getByTitle("PI PDF 预览")).toBeInTheDocument();
  });

  it("shows an export empty state and makes no preview request", async () => {
    listVersions.mockReturnValue([]);
    const { default: DocumentPage } = await import("@/app/documents/[id]/page");
    render(await DocumentPage({ params: Promise.resolve({ id: "d1" }) }));
    expect(screen.getByText("这份 PI 还没有生成 PDF")).toBeInTheDocument();
    expect(screen.queryByTitle("PI PDF 预览")).toBeNull();
  });
});
```

Mock `next/navigation`, `ExportButton`, and the server action as required by the test environment, but preserve the real `DocumentPdfPreview`.

- [ ] **Step 2: Run the focused test and verify red state**

Run: `npm.cmd test -- tests/unit/document-detail-page.test.tsx`

Expected: FAIL because the current page has no PDF preview or empty state.

- [ ] **Step 3: Implement the new detail composition**

Format the page into normal multiline TSX. Map database rows at the server/client boundary:

```ts
const previewVersions = versions.map((item) => ({
  version: item.version,
  createdAt: item.created_at,
}));
```

Render a `document-detail-header` with the back link, PI number, status badge, buyer, total, and:

```tsx
<Link className="button-link" href={`/documents/${id}/edit`}>
  编辑 {document.snapshot.type === "PI" ? "PI" : "报价单"}
</Link>
```

Keep `ExportButton` and the copy form. If `previewVersions.length > 0`, render `DocumentPdfPreview`; otherwise render a `document-preview-empty` section containing “这份 PI 还没有生成 PDF”, the edit link, and `ExportButton`.

Avoid rendering `ExportButton` twice in one state: the header owns it for exported documents and the empty state owns it for never-exported documents.

- [ ] **Step 4: Run page and preview tests**

Run:

```powershell
npm.cmd test -- tests/unit/document-detail-page.test.tsx tests/unit/document-pdf-preview.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/documents/[id]/page.tsx" tests/unit/document-detail-page.test.tsx
git commit -m "feat: show final PDF on document details"
```

### Task 4: Responsive preview and action layout

**Files:**
- Modify: `src/app/globals.css`
- Modify: `tests/e2e/workspace-responsive.spec.ts`

**Interfaces:**
- Consumes: CSS classes introduced by `DocumentPage` and `DocumentPdfPreview`.
- Produces: a desktop A4-focused preview, stacked mobile controls, and no page-level horizontal overflow.

- [ ] **Step 1: Add a failing responsive browser test**

```ts
test("document PDF detail remains usable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto(process.env.RESPONSIVE_DOCUMENT_URL!);
  await expect(page.getByRole("link", { name: "编辑 PI" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
  await expect(page.getByTitle("PI PDF 预览")).toBeVisible();
});
```

Gate this test with `test.skip(!process.env.RESPONSIVE_DOCUMENT_URL, "...")` so local suites without a seeded exported document remain deterministic.

- [ ] **Step 2: Run the focused browser test and verify red state**

Run: `npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts`

Expected: FAIL for overflow or preview sizing when `RESPONSIVE_DOCUMENT_URL` is configured; otherwise the new test is the only intentional skip.

- [ ] **Step 3: Add focused responsive styles**

Add:

```css
.document-detail-header,
.document-preview-section {
  width: min(1180px, 100%);
  margin-inline: auto;
}
.document-detail-actions,
.document-preview-toolbar,
.document-preview-downloads,
.document-version-list {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.document-preview-section {
  margin-top: 20px;
  padding: 16px;
  border: 1px solid #dbe4ee;
  border-radius: 14px;
  background: #eef2f6;
}
.document-preview-toolbar {
  justify-content: space-between;
  margin-bottom: 12px;
}
.document-pdf-frame {
  display: block;
  width: 100%;
  height: min(82vh, 1100px);
  min-height: 680px;
  border: 0;
  border-radius: 8px;
  background: white;
}
.document-version-button[aria-pressed="true"] {
  background: #176b5b;
  color: white;
}
@media (max-width: 640px) {
  .document-preview-section { padding: 8px; }
  .document-preview-toolbar { align-items: flex-start; }
  .document-pdf-frame {
    height: 72vh;
    min-height: 520px;
  }
}
```

Use existing colors and button styles where available; do not change global form or editor layout.

- [ ] **Step 4: Run responsive and component tests**

Run:

```powershell
npm.cmd test -- tests/unit/document-pdf-preview.test.tsx tests/unit/document-detail-page.test.tsx
npm.cmd run test:e2e -- tests/e2e/workspace-responsive.spec.ts
```

Expected: unit tests PASS; responsive test PASS when configured, otherwise only its explicit seed-dependent skip remains.

- [ ] **Step 5: Commit**

```bash
git add src/app/globals.css tests/e2e/workspace-responsive.spec.ts
git commit -m "style: optimize final PDF preview layout"
```

### Task 5: Edit, export, and newest-version regression

**Files:**
- Modify: `tests/e2e/ai-workspace.spec.ts`
- Modify: `docs/acceptance/quotation-pi-mvp.md`

**Interfaces:**
- Consumes: existing document editor, export endpoint, detail page, and immutable version storage.
- Produces: end-to-end evidence that editing and re-exporting changes the default preview to the new version without removing the old one.

- [ ] **Step 1: Add the end-to-end journey**

Create or reuse a valid PI fixture, navigate to its detail page, and assert:

```ts
await expect(page.getByTitle("PI PDF 预览")).toHaveAttribute(
  "src",
  /\/versions\/1\/pdf\?disposition=inline$/,
);
await page.getByRole("link", { name: "编辑 PI" }).click();
await page.getByLabel("客户公司").fill("PDF Preview Buyer Updated");
await page.getByRole("button", { name: "保存草稿" }).click();
await page.getByRole("button", { name: "导出 Excel + PDF" }).click();
await expect(page.getByText("已生成版本 2")).toBeVisible();
await expect(page.getByTitle("PI PDF 预览")).toHaveAttribute(
  "src",
  /\/versions\/2\/pdf\?disposition=inline$/,
);
await expect(page.getByRole("button", { name: /版本 1/ })).toBeVisible();
await expect(page.getByRole("button", { name: /版本 2/ })).toHaveAttribute(
  "aria-pressed",
  "true",
);
```

Use the suite's current selectors and fixture helpers where their exact labels differ. The acceptance condition is two retained versions with version 2 selected.

- [ ] **Step 2: Run the focused end-to-end suite**

Run: `npm.cmd run test:e2e -- tests/e2e/ai-workspace.spec.ts`

Expected: PASS, with only existing environment-dependent skips.

- [ ] **Step 3: Run all quality gates**

Run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Expected: every command exits 0.

- [ ] **Step 4: Perform a local browser smoke test**

Start the application with the existing development command, open an exported PI detail page, and verify:

- the displayed page count, product images, text, and totals match the downloaded PDF;
- browser PDF controls can zoom, print, and download;
- “编辑 PI” opens the full editor;
- a new export becomes the default preview;
- selecting the old version changes both PDF and Excel links back to that version;
- a never-exported draft displays the empty state.

- [ ] **Step 5: Record acceptance evidence**

Append a dated section to `docs/acceptance/quotation-pi-mvp.md` containing the commit SHA, unit/E2E counts, build result, and the PI/version numbers used for the visual comparison.

- [ ] **Step 6: Commit**

```bash
git add tests/e2e/ai-workspace.spec.ts docs/acceptance/quotation-pi-mvp.md
git commit -m "test: verify final PDF detail preview workflow"
```

## Self-Review

- Spec coverage: Tasks 1–3 implement same-file inline preview, editing entry, immutable history, switching, downloads, and the never-exported state; Task 4 covers desktop/mobile layout and fallback accessibility; Task 5 verifies the complete edit/re-export journey.
- Placeholder scan: the plan contains no TBD, TODO, deferred implementation, or unspecified error-handling steps.
- Type consistency: `DocumentExportVersion` uses `{ version, createdAt }`; the server page explicitly maps database `created_at` into `createdAt`; all preview and download URLs use the selected numeric `version`.
