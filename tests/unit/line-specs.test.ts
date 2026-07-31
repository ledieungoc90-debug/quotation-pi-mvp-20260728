import { expect, it } from "vitest";
import { formatLineSpecs } from "@/modules/documents/line-specs";

it("formats color, size, gsm and customization into display lines", () => {
  expect(
    formatLineSpecs({
      color: "Blue",
      size: "30X30",
      gsm: "380",
      customization: "绣 Logo",
    }),
  ).toEqual(["Color: Blue", "Size: 30X30 / 380 GSM", "Custom: 绣 Logo"]);
});

it("omits empty parts and keeps gsm standalone", () => {
  expect(formatLineSpecs({ gsm: "500" })).toEqual(["500 GSM"]);
  expect(formatLineSpecs({ size: " 40X40 " })).toEqual(["Size: 40X40"]);
  expect(formatLineSpecs({})).toEqual([]);
  expect(formatLineSpecs({ color: "  ", customization: "" })).toEqual([]);
});
