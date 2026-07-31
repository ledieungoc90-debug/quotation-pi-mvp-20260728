import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";
import { listProducts } from "@/modules/products/service";
import {
  aggregateFeishuCatalogProducts,
  mapFeishuProductRecord,
  toProductOption,
} from "@/modules/products/feishu-catalog";
import { getProductSource } from "./repository";
import type {
  ProductSourceAdapter,
  SourcedProductOption,
} from "./adapters";

type RegistryOptions = {
  fetch?: typeof fetch;
  localList?: typeof listProducts;
  cacheTtlMs?: number;
};

// 飞书目录短缓存：避免产品选择器每次键入都全量拉取远端表。
const CATALOG_CACHE_TTL_MS = 60_000;
const catalogCache = new Map<
  string,
  { expires: number; products: SourcedProductOption[] }
>();

export function clearProductSourceCatalogCache() {
  catalogCache.clear();
}

function matches(product: { code: string; name_en: string }, query = "") {
  const term = query.trim().toLowerCase();
  return (
    !term ||
    product.code.toLowerCase().includes(term) ||
    product.name_en.toLowerCase().includes(term)
  );
}

export function createProductSourceAdapter(
  tenantId: string,
  sourceId: string,
  options: RegistryOptions = {},
): ProductSourceAdapter {
  const source = getProductSource(tenantId, sourceId);

  if (source.type === "LOCAL") {
    const localList = options.localList ?? listProducts;
    const load = (query = "") =>
      (localList(query) as Array<any>).map(
        (product): SourcedProductOption => ({
          ...product,
          sourceId: source.id,
          sourceRecordId: product.id,
          sourceName: source.name,
        }),
      );
    return {
      async listProducts(query = "") {
        return load(query);
      },
      async getProduct(recordId) {
        return load("").find((item) => item.id === recordId) ?? null;
      },
    };
  }

  const baseTokenEnv = source.config.baseAppTokenEnv;
  const tableIdEnv = source.config.tableIdEnv;
  const config = parseFeishuEnv({
    ...process.env,
    FEISHU_APP_SECRET: process.env[source.secretRef ?? "FEISHU_APP_SECRET"],
    FEISHU_BASE_APP_TOKEN: process.env[baseTokenEnv],
    FEISHU_PRODUCT_TABLE_ID: process.env[tableIdEnv],
  });
  const client = createFeishuClient(config, { fetch: options.fetch });
  const cacheKey = `${tenantId}:${source.id}`;
  const cacheTtlMs = options.cacheTtlMs ?? CATALOG_CACHE_TTL_MS;
  const load = async () => {
    const cached = catalogCache.get(cacheKey);
    if (cached && cached.expires > Date.now()) return cached.products;
    try {
      const records = await client.listAllRecords(
        config.FEISHU_PRODUCT_TABLE_ID,
      );
      const products = aggregateFeishuCatalogProducts(
        records
          .map(mapFeishuProductRecord)
          .filter((product) => product.active),
      )
        .map(toProductOption)
        .map(
          (product): SourcedProductOption => ({
            ...product,
            sourceId: source.id,
            sourceRecordId: product.id,
            sourceName: source.name,
          }),
        );
      catalogCache.set(cacheKey, {
        expires: Date.now() + cacheTtlMs,
        products,
      });
      return products;
    } catch {
      throw new Error("Product source unavailable");
    }
  };
  return {
    async listProducts(query = "") {
      return (await load()).filter((product) => matches(product, query));
    },
    async getProduct(recordId) {
      return (await load()).find((item) => item.id === recordId) ?? null;
    },
  };
}
