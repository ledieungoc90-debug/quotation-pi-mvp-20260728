import { expect, it, vi } from "vitest";
import { saveDocumentLineImage } from "@/modules/documents/document-line-image";

it("stores a PNG under the document-line product path", async () => {
  const storage = { put: vi.fn(async () => undefined) };
  const file = new File([new Uint8Array([1, 2, 3])], "cap.png", {
    type: "image/png",
  });

  const key = await saveDocumentLineImage(file, storage as never);

  expect(key).toMatch(/^products\/document-lines\/.+\.png$/);
  expect(storage.put).toHaveBeenCalledOnce();
});

it("rejects unsupported files", async () => {
  const storage = { put: vi.fn() };
  await expect(
    saveDocumentLineImage(
      new File(["x"], "cap.gif", { type: "image/gif" }),
      storage as never,
    ),
  ).rejects.toThrow("仅支持 PNG 或 JPEG");
});

it("rejects files larger than 5MB", async () => {
  const storage = { put: vi.fn() };
  await expect(
    saveDocumentLineImage(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], "cap.jpg", {
        type: "image/jpeg",
      }),
      storage as never,
    ),
  ).rejects.toThrow("不能超过 5MB");
});
