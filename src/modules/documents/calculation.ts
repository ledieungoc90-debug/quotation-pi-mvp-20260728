export type CalculationInput = {
  lines: Array<{ quantity: number; unitPriceMinor: number }>;
  freightMinor: number;
  otherFeesMinor: number;
  discountMinor: number;
};

export function calculateTotals(input: CalculationInput) {
  for (const value of [input.freightMinor, input.otherFeesMinor, input.discountMinor]) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("Fees must be non-negative integer minor units");
  }
  const subtotalMinor = input.lines.reduce((sum, line) => {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) throw new Error("quantity must be positive");
    if (!Number.isSafeInteger(line.unitPriceMinor) || line.unitPriceMinor < 0) throw new Error("unit price must be non-negative");
    return sum + Math.round(line.quantity * line.unitPriceMinor);
  }, 0);
  const totalMinor = subtotalMinor + input.freightMinor + input.otherFeesMinor - input.discountMinor;
  if (totalMinor < 0) throw new Error("total cannot be negative");
  return { subtotalMinor, freightMinor: input.freightMinor, otherFeesMinor: input.otherFeesMinor, discountMinor: input.discountMinor, totalMinor };
}
