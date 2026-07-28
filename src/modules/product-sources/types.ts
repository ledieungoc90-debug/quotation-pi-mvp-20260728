export type ProductSourceType = "FEISHU_BASE" | "LOCAL";

export type ProductSource = {
  id: string;
  tenantId: string;
  name: string;
  type: ProductSourceType;
  enabled: boolean;
  config: Record<string, string>;
  secretRef?: string;
};

export type TenantContext = { tenantId: string };
