import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
Object.assign(process.env, {
  FEISHU_APP_ID: "cli-test",
  FEISHU_APP_SECRET: "secret",
  TEST_BASE_TOKEN: "base",
  TEST_TABLE_ID: "table",
  FEISHU_ORDER_TABLE_ID: "orders",
  FEISHU_ORDER_LINE_TABLE_ID: "lines",
  FEISHU_PROCUREMENT_TABLE_ID: "procurement",
});
const { migrate, sqlite } = await import("@/db/client");
const { upsertProductSource, upsertTenant } = await import(
  "@/modules/product-sources/repository"
);
const { createProductSourceAdapter, clearProductSourceCatalogCache } =
  await import("@/modules/product-sources/registry");

afterAll(() => sqlite.close());
beforeEach(() => {
  migrate();
  sqlite.exec("DELETE FROM product_sources; DELETE FROM tenants;");
  upsertTenant({ id: "tenant-a", name: "A" });
  upsertTenant({ id: "tenant-b", name: "B" });
  clearProductSourceCatalogCache();
});

it("creates a Feishu adapter only after tenant ownership validation", async () => {
  upsertProductSource({
    id: "source-feishu",
    tenantId: "tenant-a",
    name: "A Catalog",
    type: "FEISHU_BASE",
    enabled: true,
    config: {
      baseAppTokenEnv: "TEST_BASE_TOKEN",
      tableIdEnv: "TEST_TABLE_ID",
    },
    secretRef: "FEISHU_APP_SECRET",
  });
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ code: 0, tenant_access_token: "token" })),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 0,
          data: {
            items: [
              {
                record_id: "rec-1",
                fields: {
                  产品ID: "C01",
                  "规格SKU ID": "C01-500",
                  产品简称: "毛巾",
                  英文名称: "Towel",
                  启用状态: "启用",
                },
              },
            ],
            has_more: false,
          },
        }),
      ),
    );

  const adapter = createProductSourceAdapter("tenant-a", "source-feishu", {
    fetch: fetchMock,
  });
  // 聚合后选择器展示主 SKU（产品ID），sourceRecordId 保留组内代表记录
  expect(await adapter.listProducts("C01")).toMatchObject([
    { code: "C01", sourceId: "source-feishu", sourceRecordId: "rec-1" },
  ]);
  expect(() =>
    createProductSourceAdapter("tenant-b", "source-feishu", {
      fetch: fetchMock,
    }),
  ).toThrow("Product source not available");
});

it("does not fall back to local products when Feishu fails", async () => {
  upsertProductSource({
    id: "source-feishu",
    tenantId: "tenant-a",
    name: "A Catalog",
    type: "FEISHU_BASE",
    enabled: true,
    config: {
      baseAppTokenEnv: "TEST_BASE_TOKEN",
      tableIdEnv: "TEST_TABLE_ID",
    },
  });
  const localList = vi.fn(() => [{ id: "local" }]);
  const adapter = createProductSourceAdapter("tenant-a", "source-feishu", {
    fetch: vi.fn<typeof fetch>().mockRejectedValue(new Error("offline")),
    localList,
  });

  await expect(adapter.listProducts()).rejects.toThrow(
    "Product source unavailable",
  );
  expect(localList).not.toHaveBeenCalled();
});

it("serves repeated catalog reads from the short cache", async () => {
  upsertProductSource({
    id: "source-feishu",
    tenantId: "tenant-a",
    name: "A Catalog",
    type: "FEISHU_BASE",
    enabled: true,
    config: {
      baseAppTokenEnv: "TEST_BASE_TOKEN",
      tableIdEnv: "TEST_TABLE_ID",
    },
  });
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ code: 0, tenant_access_token: "token" })),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 0,
          data: {
            items: [
              {
                record_id: "rec-1",
                fields: {
                  产品ID: "C01",
                  "规格SKU ID": "C01-500",
                  产品简称: "毛巾",
                  英文名称: "Towel",
                  启用状态: "启用",
                },
              },
            ],
            has_more: false,
          },
        }),
      ),
    );

  const adapter = createProductSourceAdapter("tenant-a", "source-feishu", {
    fetch: fetchMock,
  });
  await adapter.listProducts();
  await adapter.listProducts("C01");
  await adapter.getProduct("rec-1");
  expect(fetchMock).toHaveBeenCalledTimes(2);

  clearProductSourceCatalogCache();
  await expect(adapter.listProducts()).rejects.toThrow(
    "Product source unavailable",
  );
});
