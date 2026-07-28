"use server";

import { resolve } from "node:path";
import { createPrivateStorage } from "@/lib/storage";
import { saveDocumentLineImage } from "@/modules/documents/document-line-image";

export async function uploadDocumentLineImageAction(formData: FormData) {
  try {
    const file = formData.get("image");
    if (!(file instanceof File) || !file.size) {
      return { ok: false as const, error: "请选择产品图片" };
    }
    const storage = createPrivateStorage(
      resolve(
        /* turbopackIgnore: true */
        process.env.PRIVATE_STORAGE_DIR ?? "./data/files",
      ),
    );
    const key = await saveDocumentLineImage(file, storage);
    return { ok: true as const, key };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "产品图片上传失败",
    };
  }
}
