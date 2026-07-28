// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppError from "@/app/error";

afterEach(cleanup);

describe("AppError", () => {
  it("explains recovery in Chinese and exposes a reload action", () => {
    render(<AppError error={new Error("RSC mismatch")} reset={vi.fn()} />);
    expect(
      screen.getByRole("heading", { name: "页面需要重新加载" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "重新加载并恢复草稿" }),
    ).toBeTruthy();
    expect(
      screen.getByText("已填写内容会从本机草稿恢复", { exact: false }),
    ).toBeTruthy();
  });
});
