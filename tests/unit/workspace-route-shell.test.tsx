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
  expect(
    screen
      .getAllByLabelText("当前公司")
      .every((select) => (select as HTMLSelectElement).value === "c1"),
  ).toBe(true);
});
