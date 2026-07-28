import { expect, it } from "vitest";
import { formatDocumentNumber } from "@/modules/documents/numbering";

it("formats quotation and PI sequence numbers", () => {
  expect(formatDocumentNumber("QUOTATION", "2026-07-16", 12)).toBe("QT-20260716-0012");
  expect(formatDocumentNumber("PI", "2026-07-16", 3)).toBe("PI-20260716-0003");
});
