import { describe, expect, it } from "vitest";
import {
  aggregateFeishuCatalogProducts,
  mapFeishuProductRecord,
  toProductOption,
} from "@/modules/products/feishu-catalog";

describe("mapFeishuProductRecord", () => {
  it("maps a Base SKU record into a searchable assistant product", () => {
    const product = mapFeishuProductRecord({
      record_id: "rec-c01",
      fields: {
        产品ID: "C01",
        "规格SKU ID": "C01-500-40X40",
        产品简称: "单面扭圈汽车吸水毛巾",
        英文名称: "Twisted Loop Towel",
        产品分类: "汽车擦干毛巾",
        产品描述: "适合车身擦干",
        尺寸: "40×40",
        颜色: "灰色、蓝色",
        材质: "80%涤纶，20%锦纶",
        GSM: "500",
        包装方式: "常规/待确认",
        可定制Logo: "是",
        可定制包装: "是",
        MOQ: "100",
        MOQ单位: "PCS",
        启用状态: "启用",
        目录主图: [
          {
            file_token: "image-token",
            name: "C01.jpg",
            type: "image/jpeg",
          },
        ],
      },
    });

    expect(product).toMatchObject({
      id: "rec-c01",
      code: "C01-500-40X40",
      productId: "C01",
      shortName: "单面扭圈汽车吸水毛巾",
      nameEn: "Twisted Loop Towel",
      size: "40×40",
      color: "灰色、蓝色",
      unit: "PCS",
      active: true,
      imageFileToken: "image-token",
    });
    expect(product.description).toContain("500 GSM");
    expect(product.description).toContain("Logo定制：是");
    expect(product.searchText).toContain("c01-500-40x40");
    expect(product.searchText).toContain("单面扭圈汽车吸水毛巾");
  });

  it("creates a picker option with a Feishu image reference", () => {
    const option = toProductOption(
      mapFeishuProductRecord({
        record_id: "rec-c01",
        fields: {
          产品ID: "C01",
          "规格SKU ID": "C01-500-40X40",
          产品简称: "单面扭圈汽车吸水毛巾",
          英文名称: "Twisted Loop Towel",
          MOQ单位: "PCS",
          启用状态: "启用",
          目录主图: [{ file_token: "image-token" }],
        },
      }),
    );

    expect(option).toMatchObject({
      id: "rec-c01",
      code: "C01-500-40X40",
      name_en: "单面扭圈汽车吸水毛巾",
      searchAliases: ["单面扭圈汽车吸水毛巾", "Twisted Loop Towel"],
      unit: "PCS",
      image_key: "feishu:image-token",
      colorOptions: [],
    });
  });

  it("falls back to the English name when the catalog short name is empty", () => {
    const option = toProductOption(
      mapFeishuProductRecord({
        record_id: "rec-english-fallback",
        fields: {
          "规格SKU ID": "C02-400-40X40",
          英文名称: "Waffle Drying Towel",
        },
      }),
    );

    expect(option.name_en).toBe("Waffle Drying Towel");
  });

  it("exposes parsed catalog colors to the product picker", () => {
    const option = toProductOption(
      mapFeishuProductRecord({
        record_id: "rec-c01-colors",
        fields: {
          产品ID: "C01",
          "规格SKU ID": "C01-500-40X40",
          产品简称: "汽车毛巾",
          颜色: "灰色、蓝色 / Red",
        },
      }),
    );
    expect(option.colorOptions).toEqual(["灰色", "蓝色", "Red"]);
  });

  it("rejects a record without a SKU identifier", () => {
    expect(() =>
      mapFeishuProductRecord({
        record_id: "rec-invalid",
        fields: { 产品ID: "C01" },
      }),
    ).toThrow("规格SKU ID");
  });
});

describe("aggregateFeishuCatalogProducts", () => {
  const record = (
    recordId: string,
    fields: Record<string, unknown>,
  ) => mapFeishuProductRecord({ record_id: recordId, fields });

  it("collapses spec SKUs into one main SKU per 产品ID", () => {
    const merged = aggregateFeishuCatalogProducts([
      record("rec-1", {
        产品ID: "C01",
        "规格SKU ID": "C01-380-30X30",
        产品简称: "汽车毛巾",
        英文名称: "Car Towel",
        材质: "超细纤维",
        GSM: "380",
        尺寸: "30X30",
        颜色: "灰色",
      }),
      record("rec-2", {
        产品ID: "C01",
        "规格SKU ID": "C01-500-40X40",
        产品简称: "汽车毛巾",
        材质: "超细纤维",
        GSM: "500",
        尺寸: "40X40",
        颜色: "蓝色 / Red",
      }),
      record("rec-3", {
        产品ID: "C02",
        "规格SKU ID": "C02-300",
        产品简称: "洗车手套",
      }),
    ]);

    expect(merged).toHaveLength(2);
    const main = merged[0];
    expect(main.code).toBe("C01");
    expect(main.id).toBe("rec-1");
    expect(main.shortName).toBe("汽车毛巾");
    // 组内一致的属性保留，规格差异（GSM/尺寸）置空待手动填写
    expect(main.material).toBe("超细纤维");
    expect(main.gsm).toBe("");
    expect(main.size).toBe("");
    expect(main.description).not.toContain("GSM");
    expect(main.description).not.toContain("尺寸");
    expect(main.description).toContain("材质：超细纤维");
    // 颜色合并为全组选项
    expect(toProductOption(main).colorOptions).toEqual([
      "灰色",
      "蓝色",
      "Red",
    ]);
    expect(merged[1].code).toBe("C02");
  });

  it("keeps spec-SKU search terms working after aggregation", () => {
    const merged = aggregateFeishuCatalogProducts([
      record("rec-1", {
        产品ID: "C01",
        "规格SKU ID": "C01-380-30X30",
        产品简称: "汽车毛巾",
      }),
      record("rec-2", {
        产品ID: "C01",
        "规格SKU ID": "C01-500-40X40",
        产品简称: "汽车毛巾",
      }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].searchText).toContain("c01-500-40x40");
  });

  it("keeps records without 产品ID as-is", () => {
    const merged = aggregateFeishuCatalogProducts([
      record("rec-solo", {
        "规格SKU ID": "MISC-01",
        产品简称: "杂项",
      }),
    ]);
    expect(merged[0].code).toBe("MISC-01");
  });
});
