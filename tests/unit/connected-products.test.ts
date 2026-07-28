import { describe, expect, it, vi } from "vitest";
import { loadConnectedProducts } from "@/modules/products/connected-service";

const env = {
  FEISHU_APP_ID: "cli_test",
  FEISHU_APP_SECRET: "secret-test",
  FEISHU_BASE_APP_TOKEN: "base-test",
  FEISHU_PRODUCT_TABLE_ID: "tbl-products",
  FEISHU_ORDER_TABLE_ID: "tbl-orders",
  FEISHU_ORDER_LINE_TABLE_ID: "tbl-lines",
  FEISHU_PROCUREMENT_TABLE_ID: "tbl-procurement",
};

describe("loadConnectedProducts", () => {
  it("returns active Feishu products for the picker", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            tenant_access_token: "tenant-token",
          }),
        ),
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
                    "规格SKU ID": "C01-500-40X40",
                    产品简称: "吸水毛巾",
                    英文名称: "Drying Towel",
                    MOQ单位: "PCS",
                    启用状态: "启用",
                  },
                },
                {
                  record_id: "rec-2",
                  fields: {
                    产品ID: "C02",
                    "规格SKU ID": "C02-400-40X40",
                    产品简称: "停用毛巾",
                    启用状态: "停用",
                  },
                },
              ],
              has_more: false,
            },
          }),
        ),
      );

    const result = await loadConnectedProducts(env, {
      fetch: fetchMock,
      fallback: () => [],
    });

    expect(result.source).toBe("feishu");
    expect(result.products.map((product) => product.code)).toEqual([
      "C01-500-40X40",
    ]);
  });

  it("uses local products when Feishu is unavailable", async () => {
    const fallback = [{ id: "local-1", code: "LOCAL-1", name_en: "Local" }];
    const result = await loadConnectedProducts(
      { ...env, FEISHU_APP_SECRET: undefined },
      { fallback: () => fallback },
    );

    expect(result).toEqual({
      source: "local",
      products: fallback,
      warning: expect.stringContaining("FEISHU_APP_SECRET"),
    });
  });
});
