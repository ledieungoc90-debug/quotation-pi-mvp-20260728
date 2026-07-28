import { listProducts } from "../service";
import { cropProductCells } from "./image-cropper";
import { recognizeCatalogCodes } from "./code-recognition";
import { renderPdfPages } from "./pdf-renderer";
import type { CroppedCell } from "./types";

export type CatalogPreviewStatus = "new" | "update" | "error";
export type CatalogPreviewItem = {
  pageNumber: number;
  position: number;
  code: string | null;
  proposedName: string | null;
  category: "Baseball Cap";
  image: Buffer;
  status: CatalogPreviewStatus;
  error?: string;
};
export type CatalogPreview = { sourceName: string; items: CatalogPreviewItem[] };

export function buildCatalogPreview(cells: CroppedCell[], codes: Array<string | null>, existingCodes: Set<string>, sourceName: string): CatalogPreview {
  const counts = new Map<string, number>();
  codes.forEach((code) => { if (code) counts.set(code, (counts.get(code) ?? 0) + 1); });
  return {
    sourceName,
    items: cells.map((cell, index) => {
      const code = codes[index] ?? null;
      const duplicate = code ? (counts.get(code) ?? 0) > 1 : false;
      const error = !code ? "无法识别产品代码" : duplicate ? "目录内产品代码重复" : undefined;
      return {
        pageNumber: cell.pageNumber,
        position: cell.position,
        code,
        proposedName: code ? `Baseball Cap ${code}` : null,
        category: "Baseball Cap" as const,
        image: cell.productImage,
        status: error ? "error" as const : existingCodes.has(code!) ? "update" as const : "new" as const,
        ...(error ? { error } : {}),
      };
    }),
  };
}

export async function previewCatalog(pdf: Buffer, sourceName: string): Promise<CatalogPreview> {
  const pages = await renderPdfPages(pdf);
  if (pages.length < 3) throw new Error("产品目录至少需要封面、产品页和联系页");
  const productPages = pages.slice(1, -1);
  const cells = (await Promise.all(productPages.map(cropProductCells))).flat();
  const codes = await recognizeCatalogCodes(cells);
  const existingCodes = new Set((listProducts("", true) as Array<{ code: string }>).map((product) => product.code));
  return buildCatalogPreview(cells, codes, existingCodes, sourceName);
}
