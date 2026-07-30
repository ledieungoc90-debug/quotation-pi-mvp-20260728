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
