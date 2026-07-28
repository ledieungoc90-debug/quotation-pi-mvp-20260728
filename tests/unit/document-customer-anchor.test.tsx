// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DocumentEditor } from "@/components/document/document-editor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("exposes the existing customer panel as the customer navigation target", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[]} customers={[]} />);

  expect(screen.getByRole("region", { name:"1 客户资料" }).getAttribute("id")).toBe("customer");
});
