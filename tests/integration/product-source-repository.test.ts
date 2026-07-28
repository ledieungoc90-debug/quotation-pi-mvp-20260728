import { afterAll, beforeEach, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { migrate, sqlite } = await import("@/db/client");
const {
  getProductSource,
  listProductSources,
  upsertProductSource,
  upsertTenant,
} = await import("@/modules/product-sources/repository");

afterAll(() => sqlite.close());

beforeEach(() => {
  migrate();
  sqlite.exec("DELETE FROM product_sources; DELETE FROM tenants;");
});

it("returns only enabled product sources owned by the requested tenant", () => {
  upsertTenant({ id: "tenant-a", name: "Tenant A" });
  upsertTenant({ id: "tenant-b", name: "Tenant B" });
  upsertProductSource({
    id: "source-a",
    tenantId: "tenant-a",
    name: "A Catalog",
    type: "LOCAL",
    enabled: true,
    config: {},
  });
  upsertProductSource({
    id: "source-disabled",
    tenantId: "tenant-a",
    name: "Disabled",
    type: "LOCAL",
    enabled: false,
    config: {},
  });
  upsertProductSource({
    id: "source-b",
    tenantId: "tenant-b",
    name: "B Catalog",
    type: "LOCAL",
    enabled: true,
    config: {},
  });

  expect(listProductSources("tenant-a").map((item) => item.id)).toEqual([
    "source-a",
  ]);
});

it("rejects a source id owned by another tenant", () => {
  upsertTenant({ id: "tenant-a", name: "Tenant A" });
  upsertTenant({ id: "tenant-b", name: "Tenant B" });
  upsertProductSource({
    id: "source-b",
    tenantId: "tenant-b",
    name: "B Catalog",
    type: "LOCAL",
    enabled: true,
    config: {},
  });

  expect(() => getProductSource("tenant-a", "source-b")).toThrow(
    "Product source not available",
  );
});
