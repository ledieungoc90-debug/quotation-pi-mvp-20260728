import { expect, it } from "vitest";
import sharp from "sharp";
import { renderPdf } from "@/modules/documents/export/pdf";
import { renderPdfFirstPagePreview } from "@/modules/documents/export/pdf-preview";
import type { DocumentSnapshot } from "@/modules/documents/types";

const snapshot: DocumentSnapshot = {
  type: "PI",
  number: "PI-PREVIEW-001",
  date: "2026-07-29",
  currency: "USD",
  seller: { company: "Seller Ltd", address: "Shenzhen", phone: "1" },
  buyer: { company: "Buyer Ltd", address: "Paris" },
  lines: [
    {
      productCode: "TOWEL-001",
      description: "Car towel",
      quantity: 2,
      unit: "PCS",
      unitPriceMinor: 1000,
    },
  ],
  freightMinor: 0,
  otherFeesMinor: 0,
  discountMinor: 0,
  totals: {
    subtotalMinor: 2000,
    freightMinor: 0,
    otherFeesMinor: 0,
    discountMinor: 0,
    totalMinor: 2000,
  },
  tradeTerm: "FOB",
  paymentTerm: "T/T",
  delivery: "15 days",
  showBank: false,
  bank: null,
};

it("renders the first page of the final PDF as a readable PNG", async () => {
  const pdf = await renderPdf(snapshot);
  const preview = await renderPdfFirstPagePreview(pdf);
  const metadata = await sharp(preview).metadata();

  expect(preview.subarray(0, 8)).toEqual(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
  expect(metadata.format).toBe("png");
  expect(metadata.width).toBeGreaterThan(800);
  expect(metadata.height).toBeGreaterThan(metadata.width ?? 0);
});
