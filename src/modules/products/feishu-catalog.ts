import type { FeishuBaseRecord } from "@/lib/feishu";
import { parseColorOptions } from "./color-options";

type Attachment = {
  file_token?: string;
  name?: string;
  type?: string;
};

export type FeishuCatalogProduct = {
  id: string;
  code: string;
  productId: string;
  shortName: string;
  nameEn: string;
  category: string;
  description: string;
  size: string;
  color: string;
  material: string;
  gsm: string;
  packaging: string;
  customLogo: string;
  customPackaging: string;
  moq: string;
  unit: string;
  active: boolean;
  imageFileToken?: string;
  searchText: string;
};

export type FeishuProductOption = {
  id: string;
  code: string;
  name_en: string;
  description: string;
  unit: string;
  image_key?: string;
  reference_price_minor: null;
  reference_currency: "USD";
  colorOptions: string[];
  searchAliases: string[];
};

function text(fields: Record<string, unknown>, key: string) {
  const value = fields[key];
  return value == null ? "" : String(value).trim();
}

export function mapFeishuProductRecord(
  record: FeishuBaseRecord,
): FeishuCatalogProduct {
  const fields = record.fields;
  const code = text(fields, "规格SKU ID");
  if (!code) {
    throw new Error(
      `Feishu product record ${record.record_id} is missing 规格SKU ID`,
    );
  }

  const productId = text(fields, "产品ID");
  const shortName = text(fields, "产品简称");
  const nameEn = text(fields, "英文名称");
  const category = text(fields, "产品分类");
  const size = text(fields, "尺寸");
  const color = text(fields, "颜色");
  const material = text(fields, "材质");
  const gsm = text(fields, "GSM");
  const packaging = text(fields, "包装方式");
  const customLogo = text(fields, "可定制Logo");
  const customPackaging = text(fields, "可定制包装");
  const moq = text(fields, "MOQ");
  const unit = text(fields, "MOQ单位") || "PCS";
  const sourceDescription = text(fields, "产品描述");
  const attachments = Array.isArray(fields["目录主图"])
    ? (fields["目录主图"] as Attachment[])
    : [];

  const description = [
    sourceDescription,
    size && `尺寸：${size}`,
    color && `颜色：${color}`,
    material && `材质：${material}`,
    gsm && `${gsm} GSM`,
    customLogo && `Logo定制：${customLogo}`,
    customPackaging && `包装定制：${customPackaging}`,
    packaging && `包装：${packaging}`,
    moq && `MOQ：${moq} ${unit}`,
  ]
    .filter(Boolean)
    .join("；");

  return {
    id: record.record_id,
    code,
    productId,
    shortName,
    nameEn,
    category,
    description,
    size,
    color,
    material,
    gsm,
    packaging,
    customLogo,
    customPackaging,
    moq,
    unit,
    active: text(fields, "启用状态") !== "停用",
    imageFileToken: attachments[0]?.file_token,
    searchText: [
      code,
      productId,
      shortName,
      nameEn,
      category,
      size,
      color,
    ]
      .join(" ")
      .toLowerCase(),
  };
}

export function toProductOption(
  product: FeishuCatalogProduct,
): FeishuProductOption {
  return {
    id: product.id,
    code: product.code,
    name_en: product.shortName || product.nameEn || product.code,
    searchAliases: [product.shortName, product.nameEn].filter(Boolean),
    description: product.description,
    unit: product.unit,
    image_key: product.imageFileToken
      ? `feishu:${product.imageFileToken}`
      : undefined,
    reference_price_minor: null,
    reference_currency: "USD",
    colorOptions: parseColorOptions(product.color),
  };
}
