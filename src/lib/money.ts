export function parseMoney(value: string): number {
  const normalized = value.trim();
  if (!/^\d+(\.\d+)?$/.test(normalized)) throw new Error("Invalid money value");
  const [whole, fraction = ""] = normalized.split(".");
  const thousandths = Number(`${whole}${fraction.padEnd(3, "0").slice(0, 3)}`);
  return Math.round(thousandths / 10);
}

export function formatMoney(minor: number): string {
  if (!Number.isSafeInteger(minor)) throw new Error("Money must use integer minor units");
  return (minor / 100).toFixed(2);
}
