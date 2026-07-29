import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readVersionPreview: vi.fn(),
}));

vi.mock("@/modules/documents/export/service", () => ({
  readVersionPreview: mocks.readVersionPreview,
}));

describe("document preview route", () => {
  beforeEach(() => {
    mocks.readVersionPreview.mockReset();
    mocks.readVersionPreview.mockResolvedValue(
      Buffer.from([137,80,78,71,13,10,26,10]),
    );
  });

  it("serves the first-page preview as an inline PNG", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/preview/route"
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/2/preview"),
      { params: Promise.resolve({ id: "d1", version: "2" }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("content-disposition")).toContain("inline;");
    expect(response.headers.get("cache-control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(response.headers.get("content-length")).toBe("8");
    expect(response.headers.get("etag")).toMatch(/^"[a-f0-9]{64}"$/);
    expect(mocks.readVersionPreview).toHaveBeenCalledWith("d1", 2);
  });

  it("returns 304 when the preview ETag matches", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/preview/route"
    );
    const context = {
      params: Promise.resolve({ id: "d1", version: "2" }),
    };
    const first = await GET(
      new Request("http://localhost/documents/d1/versions/2/preview"),
      context,
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/2/preview", {
        headers: { "If-None-Match": first.headers.get("etag") ?? "" },
      }),
      context,
    );

    expect(response.status).toBe(304);
  });

  it("rejects malformed versions before reading storage", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/preview/route"
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/nope/preview"),
      { params: Promise.resolve({ id: "d1", version: "nope" }) },
    );

    expect(response.status).toBe(400);
    expect(mocks.readVersionPreview).not.toHaveBeenCalled();
  });

  it("returns 404 when the ready version does not exist", async () => {
    mocks.readVersionPreview.mockRejectedValue(new Error("Version not found"));
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/preview/route"
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/9/preview"),
      { params: Promise.resolve({ id: "d1", version: "9" }) },
    );

    expect(response.status).toBe(404);
  });
});
