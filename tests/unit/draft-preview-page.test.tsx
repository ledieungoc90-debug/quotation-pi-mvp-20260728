// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/modules/documents/service", () => ({
  getDocument: vi.fn(() => ({
    id: "d1",
    snapshot: {
      number: "DRAFT-d1",
      type: "PI",
      buyer: { company: "Acme" },
      currency: "USD",
      totals: { totalMinor: 12300 },
    },
  })),
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("@/components/document/submit-pi-button", () => ({
  SubmitPiButton: () => <button>确认提交并生成正式 PI</button>,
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

it("shows the PDF-identical draft preview and confirmation controls", async () => {
  const { default: DraftPreviewPage } = await import(
    "@/app/documents/[id]/preview/page"
  );
  render(await DraftPreviewPage({ params: Promise.resolve({ id: "d1" }) }));

  expect(
    screen.getByTestId("workspace-route-shell").getAttribute("data-title"),
  ).toBe("PI 预览");
  expect(screen.getByRole("heading", { name: "PI 预览" })).toBeTruthy();
  expect(screen.getByText("草稿预览，不占用正式 PI 编号").className).toContain(
    "status-warning",
  );
  expect(screen.getByTitle("PI 草稿预览").getAttribute("src")).toBe(
    "/documents/d1/preview/image",
  );
  expect(screen.getByRole("link", { name: "打开完整 PDF" }).getAttribute("href")).toBe(
    "/documents/d1/preview/pdf",
  );
  expect(screen.getByRole("link", { name: "返回修改" }).getAttribute("href")).toBe(
    "/documents/d1/edit",
  );
  expect(screen.getByRole("button", { name: "确认提交并生成正式 PI" })).toBeTruthy();
});
