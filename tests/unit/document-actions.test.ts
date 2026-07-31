import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  saveDraft: vi.fn(),
  sync: vi.fn(),
  upsertCustomer: vi.fn(),
  setLastUsedCompany: vi.fn(),
}));

vi.mock("@/modules/documents/service", () => ({
  saveDraft: mocks.saveDraft,
  copyDocument: vi.fn(),
  DOCUMENT_CONFLICT: "DOCUMENT_CONFLICT",
}));
vi.mock("@/modules/orders/sync", () => ({
  syncConfiguredDocumentToFeishu: mocks.sync,
}));
vi.mock("@/modules/customers/service", () => ({
  upsertCustomer: mocks.upsertCustomer,
}));
vi.mock("@/modules/settings/company-service", () => ({
  setLastUsedCompany: mocks.setLastUsedCompany,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/modules/product-sources/bootstrap", () => ({
  DEFAULT_TENANT_ID: "tenant-test",
}));
vi.mock("@/modules/product-sources/repository", () => ({
  listProductSources: () => [{ id: "source-local-products" }],
}));

const validPayload = {
  type: "PI",
  date: "2026-07-31",
  currency: "USD",
  sourceCompanyId: "company-1",
  seller: { company: "Seller", address: "SZ", phone: "1" },
  buyer: { company: "Buyer", address: "UK" },
  lines: [
    {
      productCode: "P1",
      description: "Product",
      quantity: 1,
      unit: "PCS",
      unitPriceMinor: 100,
      sourceId: "source-local-products",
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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saveDraft.mockReturnValue({
    id: "d1",
    snapshot: { number: "DRAFT-d1" },
  });
});

it("saves a draft without synchronizing it to Feishu", async () => {
  const { saveDraftAction } = await import("@/app/documents/actions");
  const form = new FormData();
  form.set("payload", JSON.stringify(validPayload));

  await expect(saveDraftAction(form)).resolves.toMatchObject({
    ok: true,
    id: "d1",
  });
  expect(mocks.sync).not.toHaveBeenCalled();
});

it("rejects a malformed payload before touching the database", async () => {
  const { saveDraftAction } = await import("@/app/documents/actions");
  const form = new FormData();
  form.set(
    "payload",
    JSON.stringify({ type: "PI", buyer: { company: "Buyer" } }),
  );

  await expect(saveDraftAction(form)).resolves.toMatchObject({ ok: false });
  expect(mocks.saveDraft).not.toHaveBeenCalled();
});

it("rejects a client-supplied number on a new standalone document", async () => {
  const { saveDraftAction } = await import("@/app/documents/actions");
  const form = new FormData();
  form.set(
    "payload",
    JSON.stringify({ ...validPayload, number: "PI-20260801-0001" }),
  );

  const result = await saveDraftAction(form);
  expect(result).toMatchObject({ ok: false });
  expect(mocks.saveDraft).not.toHaveBeenCalled();
});

it("accepts a work-order initiated number together with its Feishu link", async () => {
  const { saveDraftAction } = await import("@/app/documents/actions");
  const form = new FormData();
  form.set(
    "payload",
    JSON.stringify({
      ...validPayload,
      number: "WW20260727-021",
      feishu: {
        procurementRecordId: "rec-procurement",
        productRecordIds: ["rec-line"],
      },
    }),
  );

  await expect(saveDraftAction(form)).resolves.toMatchObject({ ok: true });
});

it("rejects lines that reference a product source outside the tenant", async () => {
  const { saveDraftAction } = await import("@/app/documents/actions");
  const form = new FormData();
  form.set(
    "payload",
    JSON.stringify({
      ...validPayload,
      lines: [{ ...validPayload.lines[0], sourceId: "source-other-tenant" }],
    }),
  );

  const result = await saveDraftAction(form);
  expect(result).toMatchObject({ ok: false });
  expect(mocks.saveDraft).not.toHaveBeenCalled();
});
