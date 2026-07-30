import {
  collectExportIssues,
  exportDocument,
  latestMatchingVersion,
  syncExportedSnapshotToFeishu,
} from "../export/service";
import {
  getDocument,
  getDocumentFeishuSyncState,
  promoteDocumentNumber,
} from "../service";

export type SubmitDocumentResult = {
  number: string;
  version: number;
  feishuSynced: boolean;
  reused: boolean;
};

const submissions = new Map<string, Promise<SubmitDocumentResult>>();

async function performSubmission(id: string): Promise<SubmitDocumentResult> {
  const current = getDocument(id);
  if (!current) throw new Error("Document not found");
  // 先校验快照再升号：校验失败不消耗正式 PI 编号。
  const issues = collectExportIssues(current.snapshot);
  if (issues.length)
    throw Object.assign(new Error("Document is incomplete"), { issues });
  const promoted = promoteDocumentNumber(id);
  const document = getDocument(id);
  if (!document) throw new Error("Document not found");
  const existing = latestMatchingVersion(id, document.snapshot_json);
  if (existing) {
    // 仅当上次同步明确失败时重试；历史文档（state 为 null）
    // 无法确认飞书侧是否已有记录，保持原行为避免重复创建。
    const feishuSynced =
      getDocumentFeishuSyncState(id).state === "FAILED"
        ? await syncExportedSnapshotToFeishu(
            id,
            document.snapshot,
            existing.version,
          )
        : true;
    return {
      number: promoted.number,
      version: existing.version,
      feishuSynced,
      reused: true,
    };
  }
  const exported = await exportDocument(id);
  return {
    number: promoted.number,
    version: exported.version,
    feishuSynced: exported.feishuSynced,
    reused: false,
  };
}

export function submitDocument(id: string) {
  const active = submissions.get(id);
  if (active) return active;
  const submission = performSubmission(id).finally(() => {
    if (submissions.get(id) === submission) submissions.delete(id);
  });
  submissions.set(id, submission);
  return submission;
}
