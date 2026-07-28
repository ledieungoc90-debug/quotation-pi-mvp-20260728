import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";
import {
  mapFeishuProductRecord,
  toProductOption,
} from "./feishu-catalog";
import { listProducts } from "./service";

type Options<T> = {
  fetch?: typeof fetch;
  fallback: () => T[];
};

export async function loadConnectedProducts<T>(
  input: Record<string, string | undefined>,
  options: Options<T>,
) {
  try {
    const config = parseFeishuEnv(input);
    const records = await createFeishuClient(config, {
      fetch: options.fetch,
    }).listAllRecords(config.FEISHU_PRODUCT_TABLE_ID);
    const products = records
      .map(mapFeishuProductRecord)
      .filter((product) => product.active)
      .map(toProductOption);
    return { source: "feishu" as const, products };
  } catch (error) {
    return {
      source: "local" as const,
      products: options.fallback(),
      warning:
        error instanceof Error ? error.message : "Unknown Feishu product error",
    };
  }
}

export async function listDocumentProducts() {
  return loadConnectedProducts(process.env, {
    fallback: () => listProducts() as never[],
  });
}
