import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readVersionFile: vi.fn(),
}));

vi.mock("@/modules/documents/export/service", () => ({
  readVersionFile: mocks.readVersionFile,
}));

describe("document version route", () => {
  beforeEach(() => {
    mocks.readVersionFile.mockReset();
    mocks.readVersionFile.mockResolvedValue(Buffer.from("file"));
  });

  it("serves the stored PDF inline for preview", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const response = await GET(
      new Request(
        "http://localhost/documents/d1/versions/2/pdf?disposition=inline",
      ),
      { params: Promise.resolve({ id: "d1", version: "2", format: "pdf" }) },
    );

    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain("inline;");
    expect(response.headers.get("cache-control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(response.headers.get("content-length")).toBe("4");
    expect(response.headers.get("etag")).toMatch(/^"[a-f0-9]{64}"$/);
    expect(mocks.readVersionFile).toHaveBeenCalledWith("d1", 2, "pdf");
  });

  it("returns 304 when the immutable file ETag matches", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const context = {
      params: Promise.resolve({ id: "d1", version: "2", format: "pdf" }),
    };
    const first = await GET(
      new Request("http://localhost/documents/d1/versions/2/pdf"),
      context,
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/2/pdf", {
        headers: { "If-None-Match": first.headers.get("etag") ?? "" },
      }),
      context,
    );

    expect(response.status).toBe(304);
    expect(await response.text()).toBe("");
  });

  it("keeps ordinary PDF and XLSX requests as downloads", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const pdf = await GET(
      new Request("http://localhost/documents/d1/versions/2/pdf"),
      { params: Promise.resolve({ id: "d1", version: "2", format: "pdf" }) },
    );
    const xlsx = await GET(
      new Request(
        "http://localhost/documents/d1/versions/2/xlsx?disposition=inline",
      ),
      { params: Promise.resolve({ id: "d1", version: "2", format: "xlsx" }) },
    );

    expect(pdf.headers.get("content-disposition")).toContain("attachment;");
    expect(xlsx.headers.get("content-disposition")).toContain("attachment;");
  });

  it("rejects malformed versions before reading storage", async () => {
    const { GET } = await import(
      "@/app/documents/[id]/versions/[version]/[format]/route"
    );
    const response = await GET(
      new Request("http://localhost/documents/d1/versions/nope/pdf"),
      {
        params: Promise.resolve({
          id: "d1",
          version: "nope",
          format: "pdf",
        }),
      },
    );

    expect(response.status).toBe(400);
    expect(mocks.readVersionFile).not.toHaveBeenCalled();
  });
});
