import { createWorker, PSM } from "tesseract.js";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import type { CroppedCell } from "./types";

export function normalizeCatalogCode(raw: string): string | null {
  const compact = raw.toUpperCase().replace(/[—–−]/g, "-").replace(/\s+/g, "").trim();
  if (/^[A-Z]-\d{3}$/.test(compact) || /^\d{3}$/.test(compact)) return compact;
  return null;
}

export async function recognizeCatalogCodes(cells: CroppedCell[]): Promise<Array<string | null>> {
  const cachePath = resolve(process.env.PRIVATE_STORAGE_DIR ?? "./data/files", "ocr-cache");
  mkdirSync(cachePath, { recursive: true });
  const worker = await createWorker("eng", undefined, { cachePath });
  try {
    await worker.setParameters({
      tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-",
      preserve_interword_spaces: "0",
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
    });
    const results: Array<string | null> = [];
    for (const cell of cells) {
      const recognition = await worker.recognize(cell.codeRegion);
      results.push(normalizeCatalogCode(recognition.data.text));
    }
    return results;
  } finally {
    await worker.terminate();
  }
}
