// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DocumentLineEditor } from "@/components/document/document-line-editor";
import { createLineFromProduct } from "@/components/document/product-picker-model";

const baseLine = {
  productCode: "C01",
  description: "Car Towel",
  quantity: 1,
  unit: "PCS",
  price: "2.50",
};

it("renders manual spec inputs (尺寸/克重/定制要求) on a second row", () => {
  const onChange = vi.fn();
  render(
    <DocumentLineEditor
      line={{ ...baseLine, sizeOptions: ["30X30", "40X40"] }}
      index={0}
      onChange={onChange}
      onRemove={() => {}}
      onMove={() => {}}
      first
      last
      single
    />,
  );

  fireEvent.change(screen.getByLabelText("尺寸"), {
    target: { value: "30X30" },
  });
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ size: "30X30" }),
  );
  fireEvent.change(screen.getByLabelText("克重"), { target: { value: "380" } });
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ gsm: "380" }),
  );
  fireEvent.change(screen.getByLabelText("定制要求"), {
    target: { value: "绣 Logo" },
  });
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ customization: "绣 Logo" }),
  );
});

it("prefills single-option size/gsm when creating a line from a product", () => {
  const line = createLineFromProduct({
    id: "rec-1",
    code: "C01",
    name_en: "Car Towel",
    unit: "PCS",
    sizeOptions: ["30X30"],
    gsmOptions: ["380", "500"],
  });
  expect(line.size).toBe("30X30");
  expect(line.gsm).toBe("");
  expect(line.gsmOptions).toEqual(["380", "500"]);
});
