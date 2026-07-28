import type { GridCell, Rect } from "./types";

const BASE_WIDTH = 1600;
const BASE_HEIGHT = 900;

function scaleRect(rect: Rect, scaleX: number, scaleY: number): Rect {
  return {
    left: Math.round(rect.left * scaleX),
    top: Math.round(rect.top * scaleY),
    width: Math.round(rect.width * scaleX),
    height: Math.round(rect.height * scaleY),
  };
}

export function productGrid(size: { width: number; height: number }): GridCell[] {
  const scaleX = size.width / BASE_WIDTH;
  const scaleY = size.height / BASE_HEIGHT;
  const cells: GridCell[] = [];
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const left = 55 + column * 375;
      const top = 115 + row * 335;
      cells.push({
        position: row * 4 + column,
        column,
        row,
        image: scaleRect({ left, top, width: 350, height: 255 }, scaleX, scaleY),
        code: scaleRect({ left: left + 80, top: top + 265, width: 190, height: 55 }, scaleX, scaleY),
      });
    }
  }
  return cells;
}
