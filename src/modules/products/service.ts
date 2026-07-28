import { randomUUID } from "node:crypto";
import { migrate, sqlite } from "@/db/client";
import { productInput, type ProductInput } from "./schemas";

export type CatalogProductInput = {
  code: string; nameEn: string; category: string; unit: string; imageKey: string; source: string;
};

export function listProducts(query = "", includeInactive = false) {
  migrate();
  const term = `%${query.trim()}%`;
  return sqlite.prepare(`SELECT * FROM products WHERE (? = 1 OR active = 1) AND (code LIKE ? OR name_en LIKE ? OR COALESCE(name_zh,'') LIKE ?) ORDER BY code`).all(includeInactive ? 1 : 0, term, term, term);
}
export function getProduct(id:string){migrate();return sqlite.prepare("SELECT * FROM products WHERE id=?").get(id) as any;}
export function setProductActive(id:string,active:boolean){migrate();sqlite.prepare("UPDATE products SET active=?,updated_at=? WHERE id=?").run(active?1:0,new Date().toISOString(),id);}
export function deleteOrDeactivateProduct(id:string){migrate();const used=sqlite.prepare("SELECT 1 FROM documents WHERE snapshot_json LIKE ? LIMIT 1").get(`%\"productId\":\"${id}\"%`);if(used){setProductActive(id,false);return"deactivated" as const;}sqlite.prepare("DELETE FROM products WHERE id=?").run(id);return"deleted" as const;}
export function saveProduct(input: ProductInput, id?: string) {
  migrate(); const value = productInput.parse(input); const now = new Date().toISOString(); const productId = id ?? randomUUID();
  sqlite.prepare(`INSERT INTO products (id,code,name_en,name_zh,description,category,unit,image_key,reference_price_minor,reference_currency,source,active,created_at,updated_at)
    VALUES (@id,@code,@nameEn,@nameZh,@description,@category,@unit,@imageKey,@referencePriceMinor,@referenceCurrency,@source,@active,@now,@now)
    ON CONFLICT(id) DO UPDATE SET code=@code,name_en=@nameEn,name_zh=@nameZh,description=@description,category=@category,unit=@unit,image_key=@imageKey,reference_price_minor=@referencePriceMinor,reference_currency=@referenceCurrency,source=@source,active=@active,updated_at=@now`).run({ id: productId, ...value, active: value.active ? 1 : 0, imageKey: value.imageKey ?? null, referencePriceMinor: value.referencePriceMinor ?? null, now });
  return productId;
}

export function upsertCatalogProducts(items: CatalogProductInput[]) {
  migrate();
  return sqlite.transaction((rows: CatalogProductInput[]) => rows.map((row) => {
    const code = row.code.trim().toUpperCase();
    const existing = sqlite.prepare("SELECT id FROM products WHERE code=?").get(code) as { id: string } | undefined;
    return saveProduct({ ...row, code, nameZh: "", description: "", referencePriceMinor: null, referenceCurrency: "USD", active: true }, existing?.id);
  }))(items);
}
