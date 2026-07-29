import {
  exportDocument,
  latestMatchingVersion,
} from "../export/service";
import { getDocument, promoteDocumentNumber } from "../service";

export type SubmitDocumentResult = {
  number: string;
  version: number;
  feishuSynced: boolean;
  reused: boolean;
};

const submissions = new Map<string, Promise<SubmitDocumentResult>>();

async function performSubmission(id: string): Promise<SubmitDocumentResult> {
  const promoted = promoteDocumentNumber(id);
  const document = getDocument(id);
  if (!document) throw new Error("Document not found");
  const existing = latestMatchingVersion(id, document.snapshot_json);
  if (existing) {
    return {
      number: promoted.number,
      version: existing.version,
      feishuSynced: true,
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
