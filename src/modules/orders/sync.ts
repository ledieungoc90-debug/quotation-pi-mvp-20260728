import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";

type LinkedDocument = {
  number: string;
  feishu?: { procurementRecordId: string };
};

type SyncOptions = {
  tableId: string;
  updateRecord(
    tableId: string,
    recordId: string,
    fields: Record<string, unknown>,
  ): Promise<void>;
  state: "draft" | "exported";
  version?: number;
  now: number;
};

export async function syncDocumentToFeishu(
  snapshot: LinkedDocument,
  options: SyncOptions,
) {
  const recordId = snapshot.feishu?.procurementRecordId;
  if (!recordId) return { synced: false as const };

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

export async function syncConfiguredDocumentToFeishu(
  snapshot: LinkedDocument,
  state: "draft" | "exported",
  version?: number,
) {
  if (!snapshot.feishu?.procurementRecordId) {
    return { synced: false as const };
  }
  const config = parseFeishuEnv(process.env);
  const client = createFeishuClient(config);
  return syncDocumentToFeishu(snapshot, {
    tableId: config.FEISHU_PROCUREMENT_TABLE_ID,
    updateRecord: client.updateRecord,
    state,
    version,
    now: Date.now(),
  });
}
