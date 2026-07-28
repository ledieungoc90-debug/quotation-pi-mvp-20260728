import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";
import { listProducts } from "@/modules/products/service";
import {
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
};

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
  const load = async () => {
    try {
      const records = await client.listAllRecords(
        config.FEISHU_PRODUCT_TABLE_ID,
      );
      return records
        .map(mapFeishuProductRecord)
        .filter((product) => product.active)
        .map(toProductOption)
        .map(
          (product): SourcedProductOption => ({
            ...product,
            sourceId: source.id,
            sourceRecordId: product.id,
            sourceName: source.name,
          }),
        );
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
