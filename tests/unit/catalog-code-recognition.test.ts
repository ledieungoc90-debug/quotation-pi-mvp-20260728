import { describe, expect, it } from "vitest";
import { normalizeCatalogCode } from "@/modules/products/catalog/code-recognition";

describe("catalog code normalization", () => {
  it.each([
    [" A—001 ", "A-001"],
    ["A  -  004", "A-004"],
    ["0 4 8", "048"],
    ["043", "043"],
    ["C-016", "C-016"],
  ])("normalizes %s", (raw, expected) => {
    expect(normalizeCatalogCode(raw)).toBe(expected);
  });

  it.each(["", "CONTACT US", "A-01", "A-0001", "CAP 043 BLUE", "AA-001"])("rejects %s", (raw) => {
    expect(normalizeCatalogCode(raw)).toBeNull();
  });
});
