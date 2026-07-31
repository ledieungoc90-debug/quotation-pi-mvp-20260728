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
  sourceDescription: string;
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
  sizeOptions?: string[];
  gsmOptions?: string[];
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
  sizeOptions: string[];
  gsmOptions: string[];
  searchAliases: string[];
};

function text(fields: Record<string, unknown>, key: string) {
  const value = fields[key];
  return value == null ? "" : String(value).trim();
}

function buildCatalogDescription(parts: {
  sourceDescription: string;
  size: string;
  color: string;
  material: string;
  gsm: string;
  customLogo: string;
  customPackaging: string;
  packaging: string;
  moq: string;
  unit: string;
}) {
  return [
    parts.sourceDescription,
    parts.size && `尺寸：${parts.size}`,
    parts.color && `颜色：${parts.color}`,
    parts.material && `材质：${parts.material}`,
    parts.gsm && `${parts.gsm} GSM`,
    parts.customLogo && `Logo定制：${parts.customLogo}`,
    parts.customPackaging && `包装定制：${parts.customPackaging}`,
    parts.packaging && `包装：${parts.packaging}`,
    parts.moq && `MOQ：${parts.moq} ${parts.unit}`,
  ]
    .filter(Boolean)
    .join("；");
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

  const description = buildCatalogDescription({
    sourceDescription,
    size,
    color,
    material,
    gsm,
    customLogo,
    customPackaging,
    packaging,
    moq,
    unit,
  });

  return {
    id: record.record_id,
    code,
    productId,
    shortName,
    nameEn,
    category,
    sourceDescription,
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

/**
 * 按「产品ID」把规格级 SKU 记录聚合为主 SKU 选项：
 * 选择器只展示主 SKU（如 C01），克重、尺寸等规格差异由用户在单据行手动填写。
 * 组内取值一致的属性保留，存在差异的属性置空（不预填误导性规格）；
 * 颜色合并为全组选项集合；没有产品ID 的记录保持原样。
 */
export function aggregateFeishuCatalogProducts(
  products: FeishuCatalogProduct[],
): FeishuCatalogProduct[] {
  const groups = new Map<string, FeishuCatalogProduct[]>();
  const order: string[] = [];
  for (const product of products) {
    const key = product.productId || `__solo:${product.code}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(product);
  }
  return order.map((key) => {
    const members = groups.get(key)!;
    const first = members[0];
    if (!first.productId) return first;
    const uniform = (get: (p: FeishuCatalogProduct) => string) => {
      const values = new Set(members.map(get).filter(Boolean));
      return values.size === 1 ? [...values][0] : "";
    };
    const firstNonEmpty = (get: (p: FeishuCatalogProduct) => string) =>
      members.map(get).find(Boolean) ?? "";
    const colors = [
      ...new Set(members.flatMap((p) => parseColorOptions(p.color))),
    ].join("、");
    const merged = {
      sourceDescription: uniform((p) => p.sourceDescription),
      size: uniform((p) => p.size),
      color: colors,
      material: uniform((p) => p.material),
      gsm: uniform((p) => p.gsm),
      customLogo: uniform((p) => p.customLogo),
      customPackaging: uniform((p) => p.customPackaging),
      packaging: uniform((p) => p.packaging),
      moq: uniform((p) => p.moq),
      unit: firstNonEmpty((p) => p.unit) || "PCS",
    };
    return {
      id: first.id,
      code: first.productId,
      productId: first.productId,
      shortName: firstNonEmpty((p) => p.shortName),
      nameEn: firstNonEmpty((p) => p.nameEn),
      category: firstNonEmpty((p) => p.category),
      ...merged,
      // 尺寸/克重改由单据行专用字段承载，描述里不再重复。
      description: buildCatalogDescription({ ...merged, size: "", gsm: "" }),
      sizeOptions: [...new Set(members.map((p) => p.size).filter(Boolean))],
      gsmOptions: [...new Set(members.map((p) => p.gsm).filter(Boolean))],
      active: true,
      imageFileToken: members.find((p) => p.imageFileToken)?.imageFileToken,
      searchText: [...new Set(members.map((p) => p.searchText))].join(" "),
    };
  });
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
    sizeOptions: product.sizeOptions ?? (product.size ? [product.size] : []),
    gsmOptions: product.gsmOptions ?? (product.gsm ? [product.gsm] : []),
  };
}
