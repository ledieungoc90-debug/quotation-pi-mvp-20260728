import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkspaceIcon, workspaceNavItems } from "@/components/workspace/workspace-nav";

it("defines the workspace navigation in the required order", () => {
  expect(workspaceNavItems.map((item) => item.label)).toEqual([
    "首页工作台",
    "单据管理",
    "产品目录",
    "客户资料",
    "公司设置",
    "账号与权限",
  ]);
});

it("maps workspace entries to routes and keeps account permissions disabled", () => {
  expect(workspaceNavItems.map((item) => item.href)).toEqual([
    "/",
    "/documents",
    "/settings/products",
    "/#customer",
    "/settings/companies",
    undefined,
  ]);
  expect(workspaceNavItems.find((item) => item.label === "账号与权限")?.disabled).toBe(true);
});

it("renders every navigation icon as a consistent 20px stroke svg", () => {
  for (const item of workspaceNavItems) {
    const markup = renderToStaticMarkup(<WorkspaceIcon name={item.icon} />);
    expect(markup).toContain("<svg");
    expect(markup).toContain('width="20"');
    expect(markup).toContain('fill="none"');
    expect(markup).not.toMatch(/[▦▤◇♙□◉]/u);
  }
});
