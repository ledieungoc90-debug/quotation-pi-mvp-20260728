import { migrate, sqlite } from "@/db/client";
import type { ProductSource } from "./types";

type ProductSourceRow = {
  id: string;
  tenant_id: string;
  name: string;
  type: ProductSource["type"];
  enabled: number;
  config_json: string;
  secret_ref: string | null;
};

function mapSource(row: ProductSourceRow): ProductSource {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    type: row.type,
    enabled: Boolean(row.enabled),
    config: JSON.parse(row.config_json) as Record<string, string>,
    secretRef: row.secret_ref ?? undefined,
  };
}

export function upsertTenant(input: { id: string; name: string }) {
  migrate();
  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO tenants(id,name,created_at,updated_at) VALUES(?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name,updated_at=excluded.updated_at`,
    )
    .run(input.id, input.name, now, now);
}

export function upsertProductSource(input: ProductSource) {
  migrate();
  const now = new Date().toISOString();
  sqlite
    .prepare(
      `INSERT INTO product_sources(id,tenant_id,name,type,enabled,config_json,secret_ref,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET tenant_id=excluded.tenant_id,name=excluded.name,type=excluded.type,
       enabled=excluded.enabled,config_json=excluded.config_json,secret_ref=excluded.secret_ref,updated_at=excluded.updated_at`,
    )
    .run(
      input.id,
      input.tenantId,
      input.name,
      input.type,
      input.enabled ? 1 : 0,
      JSON.stringify(input.config),
      input.secretRef ?? null,
      now,
      now,
    );
}

export function listProductSources(tenantId: string) {
  migrate();
  return (
    sqlite
      .prepare(
        "SELECT * FROM product_sources WHERE tenant_id=? AND enabled=1 ORDER BY name,id",
      )
      .all(tenantId) as ProductSourceRow[]
  ).map(mapSource);
}

export function getProductSource(tenantId: string, sourceId: string) {
  migrate();
  const row = sqlite
    .prepare(
      "SELECT * FROM product_sources WHERE id=? AND tenant_id=? AND enabled=1",
    )
    .get(sourceId, tenantId) as ProductSourceRow | undefined;
  if (!row) throw new Error("Product source not available");
  return mapSource(row);
}

export function getDefaultProductSource(
  tenantId: string,
  companyId: string,
) {
  migrate();
  const row = sqlite
    .prepare(
      `SELECT ps.* FROM company_profiles cp
       JOIN product_sources ps ON ps.id=cp.default_product_source_id
       WHERE cp.id=? AND cp.tenant_id=? AND ps.tenant_id=? AND ps.enabled=1`,
    )
    .get(companyId, tenantId, tenantId) as ProductSourceRow | undefined;
  return row ? mapSource(row) : undefined;
}

export function getTenantDefaultProductSourceId(tenantId: string) {
  migrate();
  const row = sqlite
    .prepare("SELECT default_product_source_id id FROM tenants WHERE id=?")
    .get(tenantId) as { id: string | null } | undefined;
  return row?.id ?? undefined;
}

export function listCompanyProductSourceDefaults(tenantId: string) {
  migrate();
  return sqlite
    .prepare(
      "SELECT id,default_product_source_id sourceId FROM company_profiles WHERE tenant_id=?",
    )
    .all(tenantId) as Array<{ id: string; sourceId: string | null }>;
}
