import { expect, it } from "vitest";
import { buildCatalogPreview } from "@/modules/products/catalog/importer";

const cell = (pageNumber: number, position: number) => ({ pageNumber, position, productImage: Buffer.from(`image-${pageNumber}-${position}`), codeRegion: Buffer.from("code") });

it("classifies new, update, unreadable and duplicate catalog items", () => {
  const result = buildCatalogPreview(
    [cell(2, 0), cell(2, 1), cell(2, 2), cell(2, 3), cell(3, 0)],
    ["A-001", "043", null, "048", "048"],
    new Set(["043"]),
    "帽子(1).pdf",
  );

  expect(result.items.map((item) => item.status)).toEqual(["new", "update", "error", "error", "error"]);
  expect(result.items[0]).toMatchObject({ code: "A-001", proposedName: "Baseball Cap A-001", category: "Baseball Cap" });
  expect(result.items[2].error).toBe("无法识别产品代码");
  expect(result.items[3].error).toBe("目录内产品代码重复");
});
