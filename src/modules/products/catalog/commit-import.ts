import { createHash } from "node:crypto";
import { upsertCatalogProducts } from "../service";
import type { CatalogPreview } from "./importer";

type Storage = {
  put(key: string, bytes: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
};

export async function commitCatalogImport(preview: CatalogPreview, selectedIndexes: number[], storage: Storage) {
  const selected = selectedIndexes.map((index) => preview.items[index]);
  if (selected.some((item) => !item || item.status === "error" || !item.code || !item.proposedName)) {
    throw new Error("不能导入异常产品");
  }
  const stagedKeys: string[] = [];
  try {
    const rows = [];
    for (const item of selected) {
      const hash = createHash("sha256").update(item.image).digest("hex").slice(0, 12);
      const key = `products/catalog/${item.code!.toLowerCase()}-${hash}.jpg`;
      await storage.put(key, item.image);
      stagedKeys.push(key);
      rows.push({ code: item.code!, nameEn: item.proposedName!, category: item.category, unit: "PCS", imageKey: key, source: preview.sourceName });
    }
    upsertCatalogProducts(rows);
    return {
      created: selected.filter((item) => item.status === "new").length,
      updated: selected.filter((item) => item.status === "update").length,
    };
  } catch (error) {
    await Promise.allSettled(stagedKeys.map((key) => storage.delete(key)));
    throw error;
  }
}
