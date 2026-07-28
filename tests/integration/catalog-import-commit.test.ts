import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import type { CatalogPreview } from "@/modules/products/catalog/importer";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { sqlite } = await import("@/db/client");
const { listProducts } = await import("@/modules/products/service");
const { commitCatalogImport } = await import("@/modules/products/catalog/commit-import");

afterAll(() => sqlite.close());

const preview: CatalogPreview = {
  sourceName: "帽子(1).pdf",
  items: ["A-001", "A-002"].map((code, position) => ({
    pageNumber: 2,
    position,
    code,
    proposedName: `Baseball Cap ${code}`,
    category: "Baseball Cap",
    image: Buffer.from(`image-${code}`),
    status: "new" as const,
  })),
};

it("stores selected images and products", async () => {
  const files = new Map<string, Buffer>();
  const storage = {
    put: async (key: string, value: Buffer) => { files.set(key, value); },
    read: async (key: string) => files.get(key)!,
    delete: async (key: string) => { files.delete(key); },
  };

  await expect(commitCatalogImport(preview, [0, 1], storage)).resolves.toEqual({ created: 2, updated: 0 });
  expect(files.size).toBe(2);
  expect(listProducts("A-", true)).toHaveLength(2);
});

it("does not write products when image staging fails", async () => {
  let writes = 0;
  const files = new Map<string, Buffer>();
  const storage = {
    put: async (key: string, value: Buffer) => {
      writes += 1;
      if (writes === 2) throw new Error("disk full");
      files.set(key, value);
    },
    read: async (key: string) => files.get(key)!,
    delete: async (key: string) => { files.delete(key); },
  };
  const failedPreview = { ...preview, items: preview.items.map((item) => ({ ...item, code: item.code!.replace("A-", "B-"), proposedName: item.proposedName!.replace("A-", "B-") })) };

  await expect(commitCatalogImport(failedPreview, [0, 1], storage)).rejects.toThrow("disk full");
  expect(files.size).toBe(0);
  expect(listProducts("B-", true)).toHaveLength(0);
});

it("refuses error rows", async () => {
  const invalid = { ...preview, items: [{ ...preview.items[0], status: "error" as const, error: "无法识别产品代码" }] };
  const storage = { put: async () => {}, read: async () => Buffer.alloc(0), delete: async () => {} };
  await expect(commitCatalogImport(invalid, [0], storage)).rejects.toThrow("不能导入异常产品");
});
