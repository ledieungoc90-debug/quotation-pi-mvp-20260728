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

  it("creates an order-main record for a standalone exported PI", async () => {
    const createRecord = vi.fn().mockResolvedValue({ record_id: "rec-order" });
    const result = await syncDocumentToFeishu(
      {
        number: "PI-20260728-0001",
        date: "2026-07-28",
        currency: "USD",
        buyer: {
          company: "Acme",
          address: "Madrid",
          contact: "Ana",
          country: "Spain",
        },
        tradeTerm: "EXW",
        paymentTerm: "30% deposit",
        totals: { totalMinor: 123450 },
      },
      {
        tableId: "tbl-procurement",
        orderTableId: "tbl-orders",
        updateRecord: vi.fn(),
        createRecord,
        state: "exported",
        version: 1,
        now: 1785250000000,
      },
    );

    expect(result).toEqual({ synced: true, recordId: "rec-order" });
    expect(createRecord).toHaveBeenCalledWith("tbl-orders", {
      PI编号: "PI-20260728-0001",
      客户名称: "Acme",
      客户联系人: "Ana",
      收货地址: "Madrid",
      "国家/地区": "Spain",
      贸易条款: "EXW",
      付款条款: "30% deposit",
      PI填报总额: 1234.5,
      币种: "USD",
      下单日期: 1785196800000,
      订单状态: "待确认",
    });
  });
});
