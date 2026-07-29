import { getDocument } from "../service";
import { isInternalDraftNumber } from "../numbering";
import { renderPdf } from "../export/pdf";
import { renderPdfFirstPagePreview } from "../export/pdf-preview";

export async function renderDraftPdf(id: string) {
  const document = getDocument(id);
  if (!document) throw new Error("Document not found");
  const snapshot = isInternalDraftNumber(document.snapshot.number)
    ? { ...document.snapshot, number: "DRAFT" }
    : document.snapshot;
  return renderPdf(snapshot);
}

export async function renderDraftPreview(id: string) {
  return renderPdfFirstPagePreview(await renderDraftPdf(id));
}
