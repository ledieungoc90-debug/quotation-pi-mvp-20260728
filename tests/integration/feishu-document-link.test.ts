import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { sqlite } = await import("@/db/client");
const { saveDraft } = await import("@/modules/documents/service");

afterAll(() => sqlite.close());

it("preserves the PI number and Feishu linkage from a work order", () => {
  const externalNumber = `WW-${randomUUID()}`;
  const saved = saveDraft({
    type: "PI",
    number: externalNumber,
    date: "2026-07-28",
    currency: "USD",
    seller: { company: "Seller", address: "SZ", phone: "1" },
    buyer: { company: "Buyer", address: "FR" },
    lines: [
      {
        productCode: "C01-500-40X40",
        description: "Towel",
        quantity: 50,
        unit: "PCS",
        unitPriceMinor: 287,
      },
    ],
    freightMinor: 0,
    otherFeesMinor: 0,
    discountMinor: 0,
    tradeTerm: "FOB",
    paymentTerm: "",
    delivery: "",
    showBank: false,
    bank: null,
    feishu: {
      procurementRecordId: "rec-procurement",
      productRecordIds: ["rec-line"],
      sourcePiNumber: externalNumber,
    },
  });

  expect(saved.number).toBe(externalNumber);
  expect(saved.snapshot.feishu?.procurementRecordId).toBe("rec-procurement");
});
