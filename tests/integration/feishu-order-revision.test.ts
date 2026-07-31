import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;

const syncMock = vi.hoisted(() => vi.fn());
vi.mock("@/modules/orders/sync", () => ({
  syncConfiguredDocumentToFeishu: syncMock,
}));

const { sqlite } = await import("@/db/client");
const {
  saveDraft,
  getDocumentFeishuOrder,
  setDocumentFeishuOrder,
  getDocumentFeishuSyncState,
} = await import("@/modules/documents/service");
const { exportDocument } = await import("@/modules/documents/export/service");

afterAll(() => sqlite.close());
beforeEach(() => syncMock.mockReset());

const basePi = () => ({
  type: "PI" as const,
  date: "2026-07-30",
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

it("round-trips the persisted Feishu order reference", () => {
  const draft = saveDraft(basePi());
  expect(getDocumentFeishuOrder(draft.id)).toBeUndefined();
  setDocumentFeishuOrder(draft.id, "rec-order", ["l1", "l2"]);
  expect(getDocumentFeishuOrder(draft.id)).toEqual({
    recordId: "rec-order",
    lineRecordIds: ["l1", "l2"],
  });
});

it("persists the created order id and reuses it for revision exports", async () => {
  syncMock.mockResolvedValueOnce({
    synced: true,
    recordId: "rec-order",
    lineRecordIds: ["rec-line-1"],
  });
  const draft = saveDraft(basePi());
  await exportDocument(draft.id);
  expect(syncMock).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ number: expect.any(String) }),
    "exported",
    1,
    undefined,
  );
  expect(getDocumentFeishuOrder(draft.id)).toEqual({
    recordId: "rec-order",
    lineRecordIds: ["rec-line-1"],
  });
  expect(getDocumentFeishuSyncState(draft.id)).toEqual({
    state: "SYNCED",
    error: undefined,
  });

  saveDraft(
    { ...basePi(), lines: [{ ...basePi().lines[0], unitPriceMinor: 200 }] },
    draft.id,
  );
  syncMock.mockResolvedValueOnce({
    synced: true,
    recordId: "rec-order",
    lineRecordIds: ["rec-line-2"],
  });
  await exportDocument(draft.id);
  expect(syncMock).toHaveBeenNthCalledWith(
    2,
    expect.anything(),
    "exported",
    2,
    { recordId: "rec-order", lineRecordIds: ["rec-line-1"] },
  );
  expect(getDocumentFeishuOrder(draft.id)).toEqual({
    recordId: "rec-order",
    lineRecordIds: ["rec-line-2"],
  });
});

it("does not run Feishu sync when exporting a quotation", async () => {
  const draft = saveDraft({ ...basePi(), type: "QUOTATION" as const });
  const exported = await exportDocument(draft.id);
  expect(exported.feishuSynced).toBe(false);
  expect(syncMock).not.toHaveBeenCalled();
  expect(getDocumentFeishuSyncState(draft.id)).toEqual({
    state: null,
    error: undefined,
  });
});

it("records a failed sync with its error and keeps no order reference", async () => {
  syncMock.mockRejectedValueOnce(new Error("feishu down"));
  const draft = saveDraft(basePi());
  const exported = await exportDocument(draft.id);
  expect(exported.feishuSynced).toBe(false);
  expect(getDocumentFeishuOrder(draft.id)).toBeUndefined();
  expect(getDocumentFeishuSyncState(draft.id)).toEqual({
    state: "FAILED",
    error: "feishu down",
  });
});
