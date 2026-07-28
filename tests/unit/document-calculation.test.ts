import { expect, it } from "vitest";
import { calculateTotals } from "@/modules/documents/calculation";

it("calculates one authoritative total", () => {
  expect(calculateTotals({
    lines: [{ quantity: 3, unitPriceMinor: 1299 }, { quantity: 2, unitPriceMinor: 2500 }],
    freightMinor: 1800,
    otherFeesMinor: 300,
    discountMinor: 500,
  })).toEqual({ subtotalMinor: 8897, freightMinor: 1800, otherFeesMinor: 300, discountMinor: 500, totalMinor: 10497 });
});

it("rejects invalid quantities and negative totals", () => {
  expect(() => calculateTotals({ lines: [{ quantity: 0, unitPriceMinor: 1 }], freightMinor: 0, otherFeesMinor: 0, discountMinor: 0 })).toThrow("quantity");
  expect(() => calculateTotals({ lines: [], freightMinor: 0, otherFeesMinor: 0, discountMinor: 1 })).toThrow("negative");
});
