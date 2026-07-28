import { expect, it } from "vitest";
import { formatMoney, parseMoney } from "@/lib/money";

it("converts decimal strings to minor units without float drift", () => {
  expect(parseMoney("12.99")).toBe(1299);
  expect(parseMoney("0.005")).toBe(1);
  expect(formatMoney(1299)).toBe("12.99");
});
