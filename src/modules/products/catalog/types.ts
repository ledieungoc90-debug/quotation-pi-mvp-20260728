export type Rect = { left: number; top: number; width: number; height: number };

export type GridCell = {
  position: number;
  column: number;
  row: number;
  image: Rect;
  code: Rect;
};

export type RenderedPage = {
  pageNumber: number;
  width: number;
  height: number;
  png: Buffer;
};

export type CroppedCell = {
  pageNumber: number;
  position: number;
  productImage: Buffer;
  codeRegion: Buffer;
};
