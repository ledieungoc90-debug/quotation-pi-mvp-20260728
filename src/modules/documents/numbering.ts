import type { DocumentType } from "./types";

export function formatDocumentNumber(type: DocumentType, date: string, sequence: number) {
  const prefix = type === "PI" ? "PI" : "QT";
  return `${prefix}-${date.replaceAll("-", "")}-${String(sequence).padStart(4, "0")}`;
}
