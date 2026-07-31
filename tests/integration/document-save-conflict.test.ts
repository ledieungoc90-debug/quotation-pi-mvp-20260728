import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;

const { sqlite } = await import("@/db/client");
const { saveDraft, getDocument, DOCUMENT_CONFLICT } = await import(
  "@/modules/documents/service"
);
const { getSaveErrorMessage } = await import(
  "@/modules/documents/save-error-message"
);

afterAll(() => sqlite.close());

const basePi = () => ({
  type: "PI" as const,
  date: "2026-07-31",
  currency: "USD",
  seller: { company: "Seller Ltd", address: "Shenzhen", phone: "1" },
  buyer: { company: "Buyer Ltd", address: "London" },
  lines: [
    {
      productCode: "P1",
      description: "Product",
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
});

it("rejects a save based on a stale snapshot instead of overwriting", async () => {
  const draft = saveDraft(basePi());
  const loadedAt = getDocument(draft.id)!.updated_at as string;

  // 另一个窗口先保存成功，updated_at 前进。
  await new Promise((resolve) => setTimeout(resolve, 5));
  saveDraft({ ...basePi(), paymentTerm: "30% deposit" }, draft.id, loadedAt);
  const newerUpdatedAt = getDocument(draft.id)!.updated_at as string;
  expect(newerUpdatedAt).not.toBe(loadedAt);

  // 旧窗口再用过期的 baseUpdatedAt 保存，必须被拒绝且不覆盖数据。
  expect(() =>
    saveDraft({ ...basePi(), paymentTerm: "T/T stale" }, draft.id, loadedAt),
  ).toThrowError(DOCUMENT_CONFLICT);
  expect(getDocument(draft.id)!.snapshot.paymentTerm).toBe("30% deposit");
});

it("keeps legacy saves without baseUpdatedAt working", () => {
  const draft = saveDraft(basePi());
  const saved = saveDraft({ ...basePi(), paymentTerm: "L/C" }, draft.id);
  expect(saved.id).toBe(draft.id);
  expect(getDocument(draft.id)!.snapshot.paymentTerm).toBe("L/C");
});

it("maps the conflict error to an actionable message", () => {
  expect(getSaveErrorMessage(new Error(DOCUMENT_CONFLICT))).toBe(
    "文档已被其他窗口修改，请刷新页面核对后再保存",
  );
});
