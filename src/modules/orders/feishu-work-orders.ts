import type { FeishuBaseRecord } from "@/lib/feishu";

type LinkValue = { record_ids?: string[] };
type Attachment = { file_token?: string };

function text(fields: Record<string, unknown>, key: string) {
  const value = fields[key];
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "object" && item && "text" in item
          ? String((item as { text?: unknown }).text ?? "")
          : "",
      )
      .filter(Boolean)
      .join(" ");
  }
  return String(value).trim();
}

function linkedRecordIds(fields: Record<string, unknown>, key: string) {
  const value = fields[key];
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    typeof item === "object" && item
      ? ((item as LinkValue).record_ids ?? [])
      : [],
  );
}

function mapLine(record: FeishuBaseRecord) {
  const fields = record.fields;
  const unit = text(fields, "单位") || "PCS";
  const quantity = Number(text(fields, "销售数量")) || 1;
  const price = Number(text(fields, "销售单价"));
  const attachments = Array.isArray(fields["产品图片"])
    ? (fields["产品图片"] as Attachment[])
    : [];
  const description = [
    text(fields, "产品简称"),
    text(fields, "产品描述"),
    text(fields, "尺寸") && `尺寸：${text(fields, "尺寸")}`,
    text(fields, "颜色") && `颜色：${text(fields, "颜色")}`,
    text(fields, "材质/GSM") &&
      `材质/GSM：${text(fields, "材质/GSM")}`,
    text(fields, "定制方式") &&
      `定制：${text(fields, "定制方式")}`,
    text(fields, "包装要求") &&
      `包装：${text(fields, "包装要求")}`,
  ]
    .filter(Boolean)
    .join("；");

  return {
    sourceRecordId: record.record_id,
    productId: record.record_id,
    productCode:
      text(fields, "SKU编号") || text(fields, "明细编号") || "待确认",
    description,
    quantity,
    unit,
    unitPriceMinor: Number.isFinite(price) ? Math.round(price * 100) : 0,
    productImageKey: attachments[0]?.file_token
      ? `feishu:${attachments[0].file_token}`
      : undefined,
  };
}

export function buildFeishuWorkOrders(
  procurementRecords: FeishuBaseRecord[],
  productRecords: FeishuBaseRecord[],
) {
  const productById = new Map(
    productRecords.map((record) => [record.record_id, record]),
  );
  return procurementRecords.map((record) => {
    const fields = record.fields;
    const lines = linkedRecordIds(fields, "关联产品")
      .map((id) => productById.get(id))
      .filter((item): item is FeishuBaseRecord => Boolean(item))
      .map(mapLine);
    return {
      id: record.record_id,
      piNumber: text(fields, "PI编号"),
      stage: text(fields, "当前阶段"),
      quotationStatus: text(fields, "询价状态"),
      productionStatus: text(fields, "生产状态"),
      samplingStatus: text(fields, "打样状态"),
      inspectionStatus: text(fields, "质检状态"),
      nextAction: text(fields, "下一步动作"),
      issue: text(fields, "异常问题"),
      lines,
    };
  });
}
