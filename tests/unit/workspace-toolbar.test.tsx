// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { WorkspaceToolbar } from "@/components/document/workspace-toolbar";

it("renders 单据类型 as two direct buttons instead of a dropdown", () => {
  const onTypeChange = vi.fn();
  render(
    <WorkspaceToolbar type="PI" dirty={false} onTypeChange={onTypeChange} />,
  );

  const group = screen.getByRole("group", { name: "单据类型" });
  expect(group.querySelector("select")).toBeNull();
  const pi = screen.getByRole("button", { name: "PI" });
  const quotation = screen.getByRole("button", { name: "报价单" });
  expect(pi.getAttribute("aria-pressed")).toBe("true");
  expect(quotation.getAttribute("aria-pressed")).toBe("false");

  fireEvent.click(quotation);
  expect(onTypeChange).toHaveBeenCalledWith("QUOTATION");
});
