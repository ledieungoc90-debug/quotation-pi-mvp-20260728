import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { sqlite } = await import("@/db/client");
const { deleteOrDeactivateProduct, listProducts, saveProduct, upsertCatalogProducts } = await import("@/modules/products/service");

afterAll(() => sqlite.close());

it("upserts a catalog product by normalized code", () => {
  upsertCatalogProducts([{ code: " a-001 ", nameEn: "Baseball Cap A-001", category: "Baseball Cap", unit: "PCS", imageKey: "products/a-001.jpg", source: "帽子(1).pdf" }]);
  upsertCatalogProducts([{ code: "A-001", nameEn: "Baseball Cap A-001", category: "Baseball Cap", unit: "PCS", imageKey: "products/a-001-v2.jpg", source: "帽子(1).pdf" }]);

  const matches = listProducts("A-001", true) as Array<Record<string, unknown>>;
  expect(matches).toHaveLength(1);
  expect(matches[0]).toMatchObject({
    code: "A-001",
    category: "Baseball Cap",
    source: "帽子(1).pdf",
    image_key: "products/a-001-v2.jpg",
  });
});

it("deletes unused products but only deactivates products referenced by history", () => {
  const unusedId = saveProduct({ code:"DELETE-001",nameEn:"Delete me",unit:"PCS" });
  expect(deleteOrDeactivateProduct(unusedId)).toBe("deleted");
  expect(listProducts("DELETE-001", true)).toHaveLength(0);

  const usedId = saveProduct({ code:"USED-001",nameEn:"Used",unit:"PCS" });
  const now = new Date().toISOString();
  sqlite.prepare("INSERT INTO documents(id,number,type,status,buyer_company,currency,total_minor,snapshot_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)").run("doc-used","PI-USED","PI","DRAFT","Buyer","USD",0,JSON.stringify({lines:[{productId:usedId}]}),now,now);
  expect(deleteOrDeactivateProduct(usedId)).toBe("deactivated");
  expect(listProducts("USED-001", true)[0]).toMatchObject({ active:0 });
});
