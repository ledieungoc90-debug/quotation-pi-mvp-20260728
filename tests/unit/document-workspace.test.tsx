// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DocumentEditor } from "@/components/document/document-editor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const panvetor = {
  company: { id:"panvetor", company:"Panvetor", address:"", contact:"", phone:"", email:"", logo_key:null },
  payments: [], banks: [], defaultPaymentId:null, defaultBankId:null,
};
afterEach(cleanup);

it("uses EXW for a new document and preserves an existing trade term", () => {
  const { unmount } = render(
    <DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />,
  );
  expect((screen.getByLabelText("贸易条款") as HTMLInputElement).value).toBe("EXW");
  unmount();

  render(
    <DocumentEditor
      products={[]}
      settings={{}}
      companyBundles={[panvetor]}
      customers={[]}
      initial={{ tradeTerm: "FOB" }}
    />,
  );
  expect((screen.getByLabelText("贸易条款") as HTMLInputElement).value).toBe("FOB");
});

it("orders the customer-first sections and keeps the customer navigation anchor", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);
  const headings=screen.getAllByRole("heading",{level:2}).map((heading)=>heading.textContent);
  expect(headings.slice(0,3)).toEqual(["1 客户资料","2 客户需要的产品","付款与运输条款"]);
  expect(screen.getByRole("region",{name:"1 客户资料"}).getAttribute("id")).toBe("customer");
  expect(screen.getByText("报价单实时预览")).toBeTruthy();
});

it("updates the live preview while customer data changes", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);
  fireEvent.change(screen.getByLabelText("客户公司"),{target:{value:"Acme Buyer"}});
  expect(screen.getByLabelText("预览客户公司")).toHaveProperty("value", "Acme Buyer");
});

it("allows PI preview during early setup with incomplete company details", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} initial={{type:"PI"}} />);
  expect(screen.getByText("PI 实时预览")).toBeTruthy();
  expect((screen.getByRole("button",{name:"保存草稿"}) as HTMLButtonElement).disabled).toBe(false);
  const generate = screen.getByRole("button", { name: "预览 PI" }) as HTMLButtonElement;
  expect(generate.disabled).toBe(false);
  expect(generate.type).toBe("submit");
});

it("uses a secondary save action and a single primary PI preview action", () => {
  render(
    <DocumentEditor
      products={[]}
      settings={{}}
      companyBundles={[panvetor]}
      customers={[]}
      initial={{ type: "PI" }}
    />,
  );
  expect(
    screen.getByRole("button", { name: "保存草稿" }).className,
  ).toContain("button-secondary");
  expect(
    screen.getByRole("button", { name: "预览 PI" }).className,
  ).toContain("button-primary");
});

it("does not show PI formal-generation state for a quotation",()=>{
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);
  expect(screen.queryByRole("button",{name:"预览 PI"})).toBeNull();
  expect(screen.queryByText("公司资料待完善")).toBeNull();
});

it("syncs right-side party and term edits back to the left form", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);

  fireEvent.change(screen.getByLabelText("预览客户公司"), {
    target: { value: "Preview Buyer" },
  });
  expect(screen.getByLabelText("客户公司")).toHaveProperty(
    "value",
    "Preview Buyer",
  );

  fireEvent.change(screen.getByLabelText("预览付款说明"), {
    target: { value: "100% before shipment" },
  });
  expect(screen.getByLabelText("付款说明")).toHaveProperty(
    "value",
    "100% before shipment",
  );
});

it("edits the document date from the preview and keeps totals as text", () => {
  render(<DocumentEditor products={[]} settings={{}} companyBundles={[panvetor]} customers={[]} />);
  fireEvent.change(screen.getByLabelText("预览单据日期"), {
    target: { value: "2026-07-20" },
  });
  expect(screen.getByLabelText("预览单据日期")).toHaveProperty(
    "value",
    "2026-07-20",
  );
  expect(screen.queryByLabelText("编辑最终总金额")).toBeNull();
});

it("edits preview product rows and recalculates read-only totals", () => {
  render(
    <DocumentEditor
      products={[]}
      settings={{}}
      companyBundles={[panvetor]}
      customers={[]}
      initial={{
        lines: [{
          productCode: "A-001",
          description: "Cap",
          quantity: 2,
          unit: "PCS",
          unitPriceMinor: 1000,
        }],
      }}
    />,
  );

  fireEvent.change(screen.getByLabelText("预览数量 1"), {
    target: { value: "3" },
  });
  fireEvent.change(screen.getByLabelText("预览单价 1"), {
    target: { value: "12.50" },
  });

  expect(screen.getByLabelText("数量")).toHaveProperty("value", "3");
  expect(screen.getByText("37.50", { selector: ".preview-line-total" })).toBeTruthy();
  expect(screen.queryByLabelText("编辑行金额 1")).toBeNull();
});

it("edits a catalog color and uses a two-row product-name control", () => {
  render(
    <DocumentEditor
      products={[]}
      settings={{}}
      companyBundles={[panvetor]}
      customers={[]}
      initial={{
        lines: [{
          productCode: "C01",
          description: "A deliberately long product name",
          color: "Blue",
          colorOptions: ["Blue", "Gray"],
          quantity: 1,
          unit: "PCS",
          unitPriceMinor: 100,
        }],
      }}
    />,
  );

  expect(screen.getByLabelText("颜色")).toHaveProperty("value", "Blue");
  const shortName = screen.getByLabelText("产品简称");
  expect(shortName.tagName).toBe("TEXTAREA");
  fireEvent.change(shortName, { target: { value: "" } });
  const payload = document.querySelector<HTMLInputElement>('input[name="payload"]');
  expect(JSON.parse(payload?.value ?? "{}").lines[0].description).toBe("");
  expect(shortName.closest(".line-edit")?.querySelector(".line-code")).toBeTruthy();
  expect(shortName.closest(".line-edit")?.querySelector(".line-quantity")).toBeTruthy();
  expect(screen.getByText("Color: Blue")).toBeTruthy();
  expect(
    document.querySelector(
      'datalist#product-colors-0 option[value="Gray"]',
    ),
  ).toBeTruthy();
});
