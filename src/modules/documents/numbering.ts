import type { DocumentType } from "./types";

export function formatDocumentNumber(type: DocumentType, date: string, sequence: number) {
  const prefix = type === "PI" ? "PI" : "QT";
  return `${prefix}-${date.replaceAll("-", "")}-${String(sequence).padStart(4, "0")}`;
}

export function isInternalDraftNumber(number: string) {
  return /^DRAFT-[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    number,
  );
}
