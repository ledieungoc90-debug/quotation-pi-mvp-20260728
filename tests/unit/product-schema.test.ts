import { expect, it } from "vitest";
import { productInput } from "@/modules/products/schemas";

it("normalizes product codes and requires an English name", () => {
  expect(productInput.parse({ code: " bag-001 ", nameEn: "Organizer", unit: "PCS" }).code).toBe("BAG-001");
  expect(productInput.safeParse({ code: "X", nameEn: "", unit: "PCS" }).success).toBe(false);
});
