import { describe, expect, it, vi } from "vitest";
import { readExportImage } from "@/modules/documents/export/image-reader";

describe("readExportImage", () => {
  it("reads an existing local product image", async () => {
    const storage = {
      read: vi.fn().mockResolvedValue(Buffer.from([1, 2])),
    };

    const image = await readExportImage("products/item.png", {
      storage,
      downloadFeishuMedia: vi.fn(),
    });

    expect(image).toEqual({
      bytes: Buffer.from([1, 2]),
      contentType: "image/png",
      excelExtension: "png",
    });
  });

  it("downloads a Feishu image reference for export", async () => {
    const downloadFeishuMedia = vi.fn().mockResolvedValue({
      bytes: new Uint8Array([3, 4]),
      contentType: "image/jpeg",
    });

    const image = await readExportImage("feishu:file-token", {
      storage: { read: vi.fn() },
      downloadFeishuMedia,
    });

    expect(downloadFeishuMedia).toHaveBeenCalledWith("file-token");
    expect(image).toEqual({
      bytes: Buffer.from([3, 4]),
      contentType: "image/jpeg",
      excelExtension: "jpeg",
    });
  });
});
