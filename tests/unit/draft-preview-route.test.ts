import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  renderPdf: vi.fn(),
  renderImage: vi.fn(),
}));

vi.mock("@/modules/documents/preview/service", () => ({
  renderDraftPdf: mocks.renderPdf,
  renderDraftPreview: mocks.renderImage,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.renderPdf.mockResolvedValue(Buffer.from("%PDF-draft"));
  mocks.renderImage.mockResolvedValue(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  );
});

it("serves a no-store draft PDF", async () => {
  const { GET } = await import("@/app/documents/[id]/preview/pdf/route");
  const response = await GET(new Request("http://local"), {
    params: Promise.resolve({ id: "d1" }),
  });

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/pdf");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(mocks.renderPdf).toHaveBeenCalledWith("d1");
});

it("serves a no-store draft preview image", async () => {
  const { GET } = await import("@/app/documents/[id]/preview/image/route");
  const response = await GET(new Request("http://local"), {
    params: Promise.resolve({ id: "d1" }),
  });

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/png");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

it("returns 404 when the draft does not exist", async () => {
  mocks.renderImage.mockRejectedValueOnce(new Error("Document not found"));
  const { GET } = await import("@/app/documents/[id]/preview/image/route");
  const response = await GET(new Request("http://local"), {
    params: Promise.resolve({ id: "missing" }),
  });

  expect(response.status).toBe(404);
});
