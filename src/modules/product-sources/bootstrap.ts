import { migrate, sqlite } from "@/db/client";
import { upsertProductSource, upsertTenant } from "./repository";

export const DEFAULT_TENANT_ID = "tenant-baoding-meilin";
export const FEISHU_SOURCE_ID = "source-baoding-car-towels";
export const LOCAL_SOURCE_ID = "source-local-products";

export function bootstrapDefaultProductSources() {
  migrate();
  upsertTenant({
    id: DEFAULT_TENANT_ID,
    name: "保定美林纺织有限公司",
  });
  upsertProductSource({
    id: FEISHU_SOURCE_ID,
    tenantId: DEFAULT_TENANT_ID,
    name: "保定美林｜汽车毛巾产品目录",
    type: "FEISHU_BASE",
    enabled: true,
    config: {
      baseAppTokenEnv: "FEISHU_BASE_APP_TOKEN",
      tableIdEnv: "FEISHU_PRODUCT_TABLE_ID",
    },
    secretRef: "FEISHU_APP_SECRET",
  });
  upsertProductSource({
    id: LOCAL_SOURCE_ID,
    tenantId: DEFAULT_TENANT_ID,
    name: "本地产品库",
    type: "LOCAL",
    enabled: true,
    config: {},
  });

  sqlite
    .prepare(
      "UPDATE tenants SET default_product_source_id=? WHERE id=? AND default_product_source_id IS NULL",
    )
    .run(FEISHU_SOURCE_ID, DEFAULT_TENANT_ID);
  sqlite
    .prepare(
      "UPDATE company_profiles SET tenant_id=? WHERE tenant_id IS NULL",
    )
    .run(DEFAULT_TENANT_ID);
  sqlite
    .prepare(
      "UPDATE company_profiles SET default_product_source_id=? WHERE tenant_id=? AND default_product_source_id IS NULL",
    )
    .run(FEISHU_SOURCE_ID, DEFAULT_TENANT_ID);
  sqlite
    .prepare("UPDATE documents SET tenant_id=? WHERE tenant_id IS NULL")
    .run(DEFAULT_TENANT_ID);

  return {
    tenantId: DEFAULT_TENANT_ID,
    feishuSourceId: FEISHU_SOURCE_ID,
    localSourceId: LOCAL_SOURCE_ID,
  };
}
