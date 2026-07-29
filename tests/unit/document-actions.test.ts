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
  form.set(
    "payload",
    JSON.stringify({
      type: "PI",
      sourceCompanyId: "company-1",
      buyer: { company: "Buyer" },
    }),
  );

  await expect(saveDraftAction(form)).resolves.toMatchObject({
    ok: true,
    id: "d1",
  });
  expect(mocks.sync).not.toHaveBeenCalled();
});
