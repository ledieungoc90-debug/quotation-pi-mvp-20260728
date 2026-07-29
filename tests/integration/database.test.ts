import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { migrate, sqlite } = await import("@/db/client");
const { getDocument, promoteDocumentNumber, saveDraft } = await import(
  "@/modules/documents/service"
);

afterAll(() => sqlite.close());

it("enforces unique product codes and document versions", () => {
  migrate();
  const now = new Date().toISOString();
  const insert = sqlite.prepare("INSERT INTO products (id, code, name_en, unit, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  insert.run("p1", "SKU-001", "Insert", "PCS", 1, now, now);
  expect(() => insert.run("p2", "SKU-001", "Other", "PCS", 1, now, now)).toThrow();
});

it("keeps a PI on an internal number until formal promotion", () => {
  const input = {
    type: "PI" as const,
    date: "2026-07-29",
    currency: "USD",
    seller: { company: "Seller", address: "Shenzhen", phone: "1" },
    buyer: { company: "Buyer", address: "Paris" },
    lines: [
      {
        productCode: "P1",
        description: "Towel",
        quantity: 1,
        unit: "PCS",
        unitPriceMinor: 100,
      },
    ],
    freightMinor: 0,
    otherFeesMinor: 0,
    discountMinor: 0,
    tradeTerm: "FOB",
    paymentTerm: "T/T",
    delivery: "10 days",
    showBank: false,
    bank: null,
  };

  const draft = saveDraft(input);
  expect(draft.number).toMatch(/^DRAFT-/);
  expect(saveDraft(input, draft.id).number).toBe(draft.number);

  const promoted = promoteDocumentNumber(draft.id);
  expect(promoted).toMatchObject({
    number: "PI-20260729-0001",
    promoted: true,
  });
  expect(getDocument(draft.id)?.snapshot.number).toBe("PI-20260729-0001");
  expect(promoteDocumentNumber(draft.id)).toMatchObject({
    number: "PI-20260729-0001",
    promoted: false,
  });
});
