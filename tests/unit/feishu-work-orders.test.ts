import { describe, expect, it } from "vitest";
import { buildFeishuWorkOrders } from "@/modules/orders/feishu-work-orders";

describe("buildFeishuWorkOrders", () => {
  it("joins procurement work with linked product detail records", () => {
    const workOrders = buildFeishuWorkOrders(
      [
        {
          record_id: "rec-procurement",
          fields: {
            PI编号: "WW20260727-021",
            当前阶段: "采购确认",
            询价状态: "未询价",
            下一步动作: "销售补充资料",
            关联产品: [{ record_ids: ["rec-line"] }],
          },
        },
      ],
      [
        {
          record_id: "rec-line",
          fields: {
            明细编号: "WW20260727-021-01",
            SKU编号: "C01-500-40X40",
            产品简称: "汽车吸水毛巾",
            产品描述: "法国客户定制产品",
            尺寸: "40×40",
            颜色: "深灰色",
            "材质/GSM": "500 GSM",
            定制方式: "客户 Logo",
            包装要求: "独立包装",
            销售数量: "50",
            销售单价: "2.87",
            单位: "PCS",
            产品图片: [{ file_token: "image-token" }],
          },
        },
      ],
    );

    expect(workOrders).toHaveLength(1);
    expect(workOrders[0]).toMatchObject({
      id: "rec-procurement",
      piNumber: "WW20260727-021",
      stage: "采购确认",
      quotationStatus: "未询价",
      nextAction: "销售补充资料",
      lines: [
        {
          sourceRecordId: "rec-line",
          productCode: "C01-500-40X40",
          quantity: 50,
          unit: "PCS",
          unitPriceMinor: 287,
          productImageKey: "feishu:image-token",
        },
      ],
    });
    expect(workOrders[0]?.lines[0]?.description).toContain("尺寸：40×40");
    expect(workOrders[0]?.lines[0]?.description).toContain("包装：独立包装");
  });
});
