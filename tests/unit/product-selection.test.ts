import { expect, it } from "vitest";
import { applyProductToLine, createLineFromProduct, filterProducts } from "@/components/document/product-picker-model";
import { parseColorOptions } from "@/modules/products/color-options";

const product = { id:"p1",code:"A-001",name_en:"Baseball Cap A-001",description:"",unit:"PCS",image_key:"products/a-001.jpg",reference_price_minor:null,reference_currency:"USD" };

it("creates an editable line snapshot from a catalog product", () => {
  expect(createLineFromProduct(product)).toEqual({ productId:"p1",productCode:"A-001",description:"Baseball Cap A-001",quantity:1,unit:"PCS",price:"",productImageKey:"products/a-001.jpg" });
});

it("does not overwrite an entered price when selected product has no default", () => {
  const line = { ...createLineFromProduct(product), price:"12.50", description:"Custom cap" };
  expect(applyProductToLine(line, { ...product, id:"p2", code:"A-002", name_en:"Baseball Cap A-002" })).toMatchObject({ productId:"p2",productCode:"A-002",description:"Baseball Cap A-002",price:"12.50" });
  expect(line.description).toBe("Custom cap");
});

it("filters by code or English name case-insensitively", () => {
  expect(filterProducts([product,{...product,id:"p2",code:"B-010",name_en:"Bucket Hat B-010"}],"bucket").map(item=>item.id)).toEqual(["p2"]);
  expect(filterProducts([product],"a-001")).toHaveLength(1);
  expect(filterProducts([{...product,name_en:"汽车毛巾",searchAliases:["汽车毛巾","Car Towel"]}],"car towel")).toHaveLength(1);
});

it("uses only the displayed short name in a new PI line", () => {
  expect(
    createLineFromProduct({
      ...product,
      name_en: "汽车毛巾",
      description: "40×40 · 500 GSM",
      searchAliases: ["汽车毛巾", "Car Towel"],
    }).description,
  ).toBe("汽车毛巾");
});

it("parses catalog color candidates and removes duplicates", () => {
  expect(parseColorOptions("灰色、蓝色 / Red\nGreen，蓝色")).toEqual([
    "灰色",
    "蓝色",
    "Red",
    "Green",
  ]);
});

it("selects a single catalog color but leaves multiple colors open", () => {
  expect(
    createLineFromProduct({ ...product, colorOptions: ["Blue"] }),
  ).toMatchObject({ color: "Blue", colorOptions: ["Blue"] });
  expect(
    createLineFromProduct({ ...product, colorOptions: ["Blue", "Gray"] }),
  ).toMatchObject({ color: "", colorOptions: ["Blue", "Gray"] });
});
