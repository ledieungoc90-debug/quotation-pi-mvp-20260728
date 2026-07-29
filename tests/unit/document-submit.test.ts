import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDocument: vi.fn(),
  promote: vi.fn(),
  exportDocument: vi.fn(),
  latestMatchingVersion: vi.fn(),
}));

vi.mock("@/modules/documents/service", () => ({
  getDocument: mocks.getDocument,
  promoteDocumentNumber: mocks.promote,
}));
vi.mock("@/modules/documents/export/service", () => ({
  exportDocument: mocks.exportDocument,
  latestMatchingVersion: mocks.latestMatchingVersion,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.promote.mockReturnValue({
    number: "PI-20260729-0001",
    promoted: true,
  });
  mocks.getDocument.mockReturnValue({
    snapshot_json: '{"number":"PI-20260729-0001"}',
  });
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
