import { randomUUID } from "node:crypto";
import { createPrivateStorage } from "@/lib/storage";

type DocumentImageStorage = Pick<
  ReturnType<typeof createPrivateStorage>,
  "put"
>;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
};

export async function saveDocumentLineImage(
  file: File,
  storage: DocumentImageStorage,
) {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("产品图片不能超过 5MB");
  }
  const extension = extensions[file.type];
  if (!extension) throw new Error("产品图片仅支持 PNG 或 JPEG");
  const key = `products/document-lines/${randomUUID()}.${extension}`;
  await storage.put(key, Buffer.from(await file.arrayBuffer()));
  return key;
}
