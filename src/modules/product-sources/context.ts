import { bootstrapDefaultProductSources, DEFAULT_TENANT_ID } from "./bootstrap";
import { resolveInitialProductSource } from "./defaults";
import {
  getDefaultProductSource,
  getTenantDefaultProductSourceId,
  listCompanyProductSourceDefaults,
  listProductSources,
} from "./repository";
import { createProductSourceAdapter } from "./registry";

export async function loadProductSourceContext(
  companyId?: string,
  requestedSourceId?: string,
) {
  bootstrapDefaultProductSources();
  const tenantId = DEFAULT_TENANT_ID;
  const sources = listProductSources(tenantId);
  const companyDefault = companyId
    ? getDefaultProductSource(tenantId, companyId)
    : undefined;
  const selectedSourceId =
    requestedSourceId && sources.some((source) => source.id === requestedSourceId)
      ? requestedSourceId
      : resolveInitialProductSource({
          companyDefaultSourceId: companyDefault?.id,
          tenantDefaultSourceId:
            getTenantDefaultProductSourceId(tenantId),
          enabledSourceIds: sources.map((source) => source.id),
        });
  let products: Awaited<
    ReturnType<ReturnType<typeof createProductSourceAdapter>["listProducts"]>
  > = [];
  let error = "";
  if (selectedSourceId) {
    try {
      products = await createProductSourceAdapter(
        tenantId,
        selectedSourceId,
      ).listProducts();
    } catch (cause) {
      error =
        cause instanceof Error ? cause.message : "Product source unavailable";
    }
  }
  return {
    tenantId,
    sources: sources.map(({ id, name }) => ({ id, name })),
    selectedSourceId,
    products,
    error,
    companyDefaults: Object.fromEntries(
      listCompanyProductSourceDefaults(tenantId)
        .filter((item) => item.sourceId)
        .map((item) => [item.id, item.sourceId!]),
    ),
  };
}
