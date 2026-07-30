// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDocument: vi.fn(),
  listVersions: vi.fn(),
}));

vi.mock("@/modules/documents/service", () => ({
  getDocument: mocks.getDocument,
}));
vi.mock("@/modules/documents/export/service", () => ({
  listVersions: mocks.listVersions,
}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
}));
vi.mock("@/components/document/export-button", () => ({
  ExportButton: () => <button>导出 Excel + PDF</button>,
}));
vi.mock("@/app/documents/actions", () => ({
  copyDocumentAction: vi.fn(),
}));
vi.mock("@/components/workspace/workspace-route-shell", () => ({
  WorkspaceRouteShell: ({
    children,
    title,
    status,
  }: {
    children: React.ReactNode;
    title: string;
    status: string;
  }) => (
    <div
      data-testid="workspace-route-shell"
      data-title={title}
      data-status={status}
    >
      {children}
    </div>
  ),
}));

afterEach(cleanup);

describe("document detail page", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.getDocument.mockReturnValue({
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
    mocks.listVersions.mockReturnValue([
      { version: 2, created_at: "2026-07-29T09:00:00.000Z" },
    ]);
    const { default: DocumentPage } = await import("@/app/documents/[id]/page");

    render(await DocumentPage({ params: Promise.resolve({ id: "d1" }) }));

    expect(
      screen.getByTestId("workspace-route-shell").getAttribute("data-title"),
    ).toBe("PI-20260729-0001");
    expect(screen.getByRole("link", { name: "编辑 PI" }).getAttribute("href")).toBe(
      "/documents/d1/edit",
    );
    expect(screen.getByText("已导出").className).toContain("status-badge");
    expect(screen.getByTitle("PI PDF 第一页预览")).toBeTruthy();
    expect(screen.queryByTitle("PI PDF 预览")).toBeNull();
  });

  it("shows an export empty state without a PDF frame", async () => {
    mocks.listVersions.mockReturnValue([]);
    const { default: DocumentPage } = await import("@/app/documents/[id]/page");

    render(await DocumentPage({ params: Promise.resolve({ id: "d1" }) }));

    expect(screen.getByText("这份 PI 还没有生成 PDF")).toBeTruthy();
    expect(screen.queryByTitle("PI PDF 第一页预览")).toBeNull();
  });

  it("warns when saved edits are newer than the displayed export", async () => {
    mocks.getDocument.mockReturnValue({
      id: "d1",
      status: "DRAFT",
      snapshot: {
        number: "PI-20260729-0001",
        type: "PI",
        buyer: { company: "Buyer" },
        currency: "USD",
        totals: { totalMinor: 400 },
      },
    });
    mocks.listVersions.mockReturnValue([
      { version: 2, created_at: "2026-07-29T09:00:00.000Z" },
    ]);
    const { default: DocumentPage } = await import("@/app/documents/[id]/page");

    render(await DocumentPage({ params: Promise.resolve({ id: "d1" }) }));

    expect(screen.getByText("有修改待重新导出")).toBeTruthy();
    expect(
      screen.getByText("当前预览仍为最近一次导出的 PDF"),
    ).toBeTruthy();
  });
});
