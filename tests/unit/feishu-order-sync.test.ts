import { describe, expect, it, vi } from "vitest";
import { syncDocumentToFeishu } from "@/modules/orders/sync";

describe("syncDocumentToFeishu", () => {
  it("updates the linked procurement record without creating duplicates", async () => {
    const updateRecord = vi.fn().mockResolvedValue(undefined);
    const snapshot = {
      number: "WW20260727-021",
      feishu: {
        procurementRecordId: "rec-procurement",
        productRecordIds: ["rec-line"],
      },
    };

    const result = await syncDocumentToFeishu(snapshot, {
      tableId: "tbl-procurement",
      updateRecord,
      state: "exported",
      version: 2,
      now: 1785250000000,
    });

    expect(result).toEqual({ synced: true });
    expect(updateRecord).toHaveBeenCalledWith(
      "tbl-procurement",
      "rec-procurement",
      {
        PI编号: "WW20260727-021",
        当前阶段: "采购确认",
        下一步动作: "AI助手已生成 PI 第 2 版，请采购核对并继续询价/打样。",
        最后更新时间: 1785250000000,
      },
    );
  });

  it("skips documents that are not linked to Feishu", async () => {
    const updateRecord = vi.fn();
    const result = await syncDocumentToFeishu(
      { number: "PI-1" },
      {
        tableId: "tbl-procurement",
        updateRecord,
        state: "draft",
        now: 1785250000000,
      },
    );

    expect(result).toEqual({ synced: false });
    expect(updateRecord).not.toHaveBeenCalled();
  });
});
