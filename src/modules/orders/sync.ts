import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";
import { formatLineSpecs } from "@/modules/documents/line-specs";

type LinkedDocument = {
  number: string;
  date?: string;
  currency?: string;
  buyer?: {
    company: string;
    address: string;
    contact?: string;
    country?: string;
  };
  tradeTerm?: string;
  paymentTerm?: string;
  totals?: { totalMinor: number };
  lines?: Array<{
    productCode: string;
    description: string;
    quantity: number;
    unit: string;
    unitPriceMinor: number;
    color?: string;
    size?: string;
    gsm?: string;
    customization?: string;
    sourceRecordId?: string;
  }>;
  feishu?: { procurementRecordId: string };
};

type SyncOptions = {
  tableId: string;
  orderTableId?: string;
  orderLineTableId?: string;
  updateRecord(
    tableId: string,
    recordId: string,
    fields: Record<string, unknown>,
  ): Promise<void>;
  createRecord?(
    tableId: string,
    fields: Record<string, unknown>,
  ): Promise<{ record_id: string }>;
  deleteRecord?(tableId: string, recordId: string): Promise<void>;
  existingOrder?: { recordId: string; lineRecordIds?: string[] };
  state: "draft" | "exported";
  version?: number;
  now: number;
};

export type FeishuOrderRef = NonNullable<SyncOptions["existingOrder"]>;

function compactFields(fields: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(fields).filter(
      ([, value]) =>
        value !== "" &&
        value != null &&
        (!Array.isArray(value) || value.length > 0),
    ),
  );
}

function normalizeUnit(unit: string) {
  const value = unit.trim().toLowerCase();
  return ["pcs", "set", "kg", "carton"].includes(value) ? value : undefined;
}

export async function syncDocumentToFeishu(
  snapshot: LinkedDocument,
  options: SyncOptions,
) {
  const recordId = snapshot.feishu?.procurementRecordId;
  if (recordId) {
    const exported = options.state === "exported";
    await options.updateRecord(options.tableId, recordId, {
      PI编号: snapshot.number,
      ...(exported ? { 当前阶段: "采购确认" } : {}),
      下一步动作: exported
        ? `AI助手已生成 PI 第 ${options.version ?? 1} 版，请采购核对并继续询价/打样。`
        : "AI助手已创建 PI 草稿，待销售完善客户与商务条款。",
      最后更新时间: options.now,
    });
    return { synced: true as const };
  }

  if (
    options.state !== "exported" ||
    !options.orderTableId ||
    !options.createRecord
  ) {
    return { synced: false as const };
  }

  const orderFields = (isCreate: boolean) =>
    compactFields({
      PI编号: snapshot.number,
      客户名称: snapshot.buyer?.company,
      客户联系人: snapshot.buyer?.contact,
      收货地址: snapshot.buyer?.address,
      "国家/地区": snapshot.buyer?.country,
      贸易条款: snapshot.tradeTerm,
      付款条款: snapshot.paymentTerm,
      PI填报总额:
        snapshot.totals?.totalMinor == null
          ? undefined
          : snapshot.totals.totalMinor / 100,
      币种: snapshot.currency,
      下单日期: snapshot.date
        ? Date.parse(`${snapshot.date}T00:00:00Z`)
        : undefined,
      ...(isCreate ? { 订单状态: "待确认" } : {}),
      选择产品SKU: [
        ...new Set(
          (snapshot.lines ?? [])
            .map((line) => line.sourceRecordId)
            .filter((id): id is string => Boolean(id)),
        ),
      ],
    });

  const createLines = async (orderRecordId: string) => {
    const lineRecordIds: string[] = [];
    if (!options.orderLineTableId) return lineRecordIds;
    for (const [index, line] of (snapshot.lines ?? []).entries()) {
      const lineRecord = await options.createRecord!(
        options.orderLineTableId,
        compactFields({
          明细编号: `${snapshot.number}-${String(index + 1).padStart(2, "0")}`,
          关联订单: [orderRecordId],
          选择目录SKU: line.sourceRecordId
            ? [line.sourceRecordId]
            : undefined,
          SKU编号: line.productCode,
          产品简称: line.description,
          产品描述: [
            line.description,
            ...formatLineSpecs({ ...line, color: undefined }),
          ].join("\n"),
          颜色: line.color,
          销售数量: line.quantity,
          单位: normalizeUnit(line.unit),
          销售单价: line.unitPriceMinor / 100,
          销售金额: (line.quantity * line.unitPriceMinor) / 100,
          明细状态: "待确认",
        }),
      );
      lineRecordIds.push(lineRecord.record_id);
    }
    return lineRecordIds;
  };

  const existing = options.existingOrder;
  if (existing) {
    await options.updateRecord(
      options.orderTableId,
      existing.recordId,
      orderFields(false),
    );
    if (options.orderLineTableId && options.deleteRecord) {
      for (const lineRecordId of existing.lineRecordIds ?? []) {
        await options.deleteRecord(options.orderLineTableId, lineRecordId);
      }
    }
    const lineRecordIds = await createLines(existing.recordId);
    return {
      synced: true as const,
      recordId: existing.recordId,
      ...(lineRecordIds.length ? { lineRecordIds } : {}),
    };
  }

  const created = await options.createRecord(
    options.orderTableId,
    orderFields(true),
  );
  const lineRecordIds = await createLines(created.record_id);
  return {
    synced: true as const,
    recordId: created.record_id,
    ...(lineRecordIds.length ? { lineRecordIds } : {}),
  };
}

export async function syncConfiguredDocumentToFeishu(
  snapshot: LinkedDocument,
  state: "draft" | "exported",
  version?: number,
  existingOrder?: FeishuOrderRef,
) {
  if (!snapshot.feishu?.procurementRecordId && state !== "exported") {
    return { synced: false as const };
  }
  const config = parseFeishuEnv(process.env);
  const client = createFeishuClient(config);
  return syncDocumentToFeishu(snapshot, {
    tableId: config.FEISHU_PROCUREMENT_TABLE_ID,
    orderTableId: config.FEISHU_ORDER_TABLE_ID,
    orderLineTableId: config.FEISHU_ORDER_LINE_TABLE_ID,
    updateRecord: client.updateRecord,
    createRecord: client.createRecord,
    deleteRecord: client.deleteRecord,
    existingOrder,
    state,
    version,
    now: Date.now(),
  });
}
