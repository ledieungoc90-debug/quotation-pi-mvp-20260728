import { expect, it } from "vitest";
import {
  formatDocumentNumber,
  isInternalDraftNumber,
} from "@/modules/documents/numbering";

it("formats quotation and PI sequence numbers", () => {
  expect(formatDocumentNumber("QUOTATION", "2026-07-16", 12)).toBe("QT-20260716-0012");
  expect(formatDocumentNumber("PI", "2026-07-16", 3)).toBe("PI-20260716-0003");
});

it("recognizes only internal draft document numbers", () => {
  expect(isInternalDraftNumber("DRAFT-9d49cf30-8164-446c-9d3c-4bbb5e72bd55")).toBe(
    true,
  );
  expect(isInternalDraftNumber("PI-20260716-0003")).toBe(false);
  expect(isInternalDraftNumber("DRAFT")).toBe(false);
});
