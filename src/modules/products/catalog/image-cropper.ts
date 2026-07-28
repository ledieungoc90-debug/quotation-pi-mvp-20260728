import sharp from "sharp";
import { productGrid } from "./layout";
import type { CroppedCell, RenderedPage } from "./types";

export async function cropProductCells(page: RenderedPage): Promise<CroppedCell[]> {
  return Promise.all(productGrid(page).map(async (cell) => ({
    pageNumber: page.pageNumber,
    position: cell.position,
    productImage: await sharp(page.png).extract(cell.image).jpeg({ quality: 88 }).toBuffer(),
    codeRegion: await sharp(page.png).extract(cell.code).grayscale().normalize().png().toBuffer(),
  })));
}
