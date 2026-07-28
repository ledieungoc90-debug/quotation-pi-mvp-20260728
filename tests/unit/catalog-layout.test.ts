import { describe, expect, it } from "vitest";
import { productGrid } from "@/modules/products/catalog/layout";

describe("hat catalog grid", () => {
  it("returns eight product cells in reading order", () => {
    const cells = productGrid({ width: 1600, height: 900 });

    expect(cells).toHaveLength(8);
    expect(cells.map((cell) => cell.position)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(cells.map((cell) => [cell.column, cell.row])).toEqual([
      [0, 0], [1, 0], [2, 0], [3, 0],
      [0, 1], [1, 1], [2, 1], [3, 1],
    ]);
    expect(cells.every((cell) => cell.image.width > 250 && cell.code.height > 30)).toBe(true);
  });

  it("scales coordinates for rendered page size", () => {
    const original = productGrid({ width: 1600, height: 900 })[0];
    const doubled = productGrid({ width: 3200, height: 1800 })[0];
    expect(doubled.image).toEqual({
      left: original.image.left * 2,
      top: original.image.top * 2,
      width: original.image.width * 2,
      height: original.image.height * 2,
    });
  });

  it("uses a tight centered label crop so product backgrounds do not confuse OCR", () => {
    const cell = productGrid({ width: 1600, height: 900 })[0];
    expect(cell.code.width).toBeLessThan(cell.image.width);
    expect(cell.code.left).toBeGreaterThan(cell.image.left);
    expect(cell.code.height).toBeLessThan(60);
  });
});
