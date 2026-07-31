import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDocument: vi.fn(),
  promote: vi.fn(),
  getFeishuSyncState: vi.fn(),
  collectExportIssues: vi.fn(),
  exportDocument: vi.fn(),
  latestMatchingVersion: vi.fn(),
  syncExportedSnapshot: vi.fn(),
}));

vi.mock("@/modules/documents/service", () => ({
  getDocument: mocks.getDocument,
  promoteDocumentNumber: mocks.promote,
  getDocumentFeishuSyncState: mocks.getFeishuSyncState,
}));
vi.mock("@/modules/documents/export/service", () => ({
  collectExportIssues: mocks.collectExportIssues,
  exportDocument: mocks.exportDocument,
  latestMatchingVersion: mocks.latestMatchingVersion,
  syncExportedSnapshotToFeishu: mocks.syncExportedSnapshot,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.promote.mockReturnValue({
    number: "PI-20260729-0001",
    promoted: true,
  });
  mocks.getDocument.mockReturnValue({
    snapshot_json: '{"number":"PI-20260729-0001"}',
    snapshot: { number: "PI-20260729-0001" },
  });
  mocks.getFeishuSyncState.mockReturnValue({ state: "SYNCED" });
  mocks.collectExportIssues.mockReturnValue([]);
  mocks.latestMatchingVersion.mockReturnValue(undefined);
  mocks.exportDocument.mockResolvedValue({
    version: 1,
    feishuSynced: true,
  });
});

it("promotes a draft before creating the formal version", async () => {
  const { submitDocument } = await import("@/modules/documents/submit/service");

  await expect(submitDocument("d1")).resolves.toEqual({
    number: "PI-20260729-0001",
    version: 1,
    feishuSynced: true,
    reused: false,
  });
  expect(mocks.promote).toHaveBeenCalledWith("d1");
  expect(mocks.exportDocument).toHaveBeenCalledWith("d1");
});

it("reuses the matching formal version instead of creating a duplicate", async () => {
  mocks.promote.mockReturnValue({
    number: "PI-20260729-0001",
    promoted: false,
  });
  mocks.latestMatchingVersion.mockReturnValue({ version: 3 });
  const { submitDocument } = await import("@/modules/documents/submit/service");

  await expect(submitDocument("d1")).resolves.toEqual({
    number: "PI-20260729-0001",
    version: 3,
    feishuSynced: true,
    reused: true,
  });
  expect(mocks.exportDocument).not.toHaveBeenCalled();
  expect(mocks.syncExportedSnapshot).not.toHaveBeenCalled();
});

it("retries a failed Feishu sync when reusing the formal version", async () => {
  mocks.promote.mockReturnValue({
    number: "PI-20260729-0001",
    promoted: false,
  });
  mocks.latestMatchingVersion.mockReturnValue({ version: 3 });
  mocks.getFeishuSyncState.mockReturnValue({
    state: "FAILED",
    error: "Feishu API request failed",
  });
  mocks.syncExportedSnapshot.mockResolvedValue(true);
  const { submitDocument } = await import("@/modules/documents/submit/service");

  await expect(submitDocument("d-retry")).resolves.toEqual({
    number: "PI-20260729-0001",
    version: 3,
    feishuSynced: true,
    reused: true,
  });
  expect(mocks.exportDocument).not.toHaveBeenCalled();
  expect(mocks.syncExportedSnapshot).toHaveBeenCalledWith(
    "d-retry",
    { number: "PI-20260729-0001" },
    3,
  );
});

it("reports feishuSynced false when the reused-version retry fails again", async () => {
  mocks.promote.mockReturnValue({
    number: "PI-20260729-0001",
    promoted: false,
  });
  mocks.latestMatchingVersion.mockReturnValue({ version: 3 });
  mocks.getFeishuSyncState.mockReturnValue({ state: "FAILED" });
  mocks.syncExportedSnapshot.mockResolvedValue(false);
  const { submitDocument } = await import("@/modules/documents/submit/service");

  await expect(submitDocument("d-retry-fail")).resolves.toMatchObject({
    feishuSynced: false,
    reused: true,
  });
});

it("keeps legacy documents without a recorded sync state on the old path", async () => {
  mocks.promote.mockReturnValue({
    number: "PI-20260729-0001",
    promoted: false,
  });
  mocks.latestMatchingVersion.mockReturnValue({ version: 2 });
  mocks.getFeishuSyncState.mockReturnValue({ state: null });
  const { submitDocument } = await import("@/modules/documents/submit/service");

  await expect(submitDocument("d-legacy")).resolves.toMatchObject({
    feishuSynced: true,
    reused: true,
  });
  expect(mocks.syncExportedSnapshot).not.toHaveBeenCalled();
});

it("does not promote the formal number when validation fails", async () => {
  mocks.collectExportIssues.mockReturnValue([
    { field: "buyer.company", message: "客户公司名称必填" },
  ]);
  const { submitDocument } = await import("@/modules/documents/submit/service");

  await expect(submitDocument("d-invalid")).rejects.toMatchObject({
    message: "Document is incomplete",
    issues: [{ field: "buyer.company", message: "客户公司名称必填" }],
  });
  expect(mocks.promote).not.toHaveBeenCalled();
  expect(mocks.exportDocument).not.toHaveBeenCalled();
});

it("coalesces simultaneous confirmation requests", async () => {
  let release!: () => void;
  mocks.exportDocument.mockReturnValue(
    new Promise((resolve) => {
      release = () => resolve({ version: 1, feishuSynced: true });
    }),
  );
  const { submitDocument } = await import("@/modules/documents/submit/service");

  const first = submitDocument("d2");
  const second = submitDocument("d2");
  release();

  await expect(Promise.all([first, second])).resolves.toHaveLength(2);
  expect(mocks.exportDocument).toHaveBeenCalledTimes(1);
});
