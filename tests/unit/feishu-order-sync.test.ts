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

  it("updates the existing standalone order on revision instead of creating a duplicate", async () => {
    const updateRecord = vi.fn().mockResolvedValue(undefined);
    const deleteRecord = vi.fn().mockResolvedValue(undefined);
    const createRecord = vi
      .fn()
      .mockResolvedValueOnce({ record_id: "rec-line-new-1" });

    const result = await syncDocumentToFeishu(
      {
        number: "PI-20260728-0003",
        date: "2026-07-28",
        currency: "USD",
        buyer: { company: "Acme", address: "Madrid" },
        tradeTerm: "EXW",
        paymentTerm: "T/T",
        totals: { totalMinor: 5000 },
        lines: [
          {
            productCode: "C01",
            description: "Blue car towel",
            quantity: 20,
            unit: "PCS",
            unitPriceMinor: 250,
            sourceRecordId: "rec-catalog-c01",
          },
        ],
      },
      {
        tableId: "tbl-procurement",
        orderTableId: "tbl-orders",
        orderLineTableId: "tbl-lines",
        updateRecord,
        createRecord,
        deleteRecord,
        existingOrder: {
          recordId: "rec-order",
          lineRecordIds: ["rec-line-old-1", "rec-line-old-2"],
        },
        state: "exported",
        version: 2,
        now: 1785250000000,
      },
    );

    expect(result).toEqual({
      synced: true,
      recordId: "rec-order",
      lineRecordIds: ["rec-line-new-1"],
    });
    expect(updateRecord).toHaveBeenCalledTimes(1);
    expect(updateRecord).toHaveBeenCalledWith(
      "tbl-orders",
      "rec-order",
      expect.objectContaining({ PI编号: "PI-20260728-0003", PI填报总额: 50 }),
    );
    expect(updateRecord.mock.calls[0][2]).not.toHaveProperty("订单状态");
    expect(deleteRecord).toHaveBeenNthCalledWith(1, "tbl-lines", "rec-line-old-1");
    expect(deleteRecord).toHaveBeenNthCalledWith(2, "tbl-lines", "rec-line-old-2");
    expect(createRecord).toHaveBeenCalledTimes(1);
    expect(createRecord).toHaveBeenCalledWith(
      "tbl-lines",
      expect.objectContaining({ 关联订单: ["rec-order"], 销售数量: 20 }),
    );
  });

  it("creates linked product-detail records for every standalone PI line", async () => {
    const createRecord = vi
      .fn()
      .mockResolvedValueOnce({ record_id: "rec-order" })
      .mockResolvedValueOnce({ record_id: "rec-line-1" })
      .mockResolvedValueOnce({ record_id: "rec-line-2" });

    const result = await syncDocumentToFeishu(
      {
        number: "PI-20260728-0002",
        date: "2026-07-28",
        currency: "USD",
        buyer: { company: "Acme", address: "Madrid" },
        tradeTerm: "EXW",
        paymentTerm: "T/T",
        totals: { totalMinor: 3500 },
        lines: [
          {
            productCode: "C01",
            description: "Blue car towel",
            color: "Blue",
            quantity: 10,
            unit: "PCS",
            unitPriceMinor: 250,
            sourceRecordId: "rec-catalog-c01",
          },
          {
            productCode: "CUSTOM-1",
            description: "Custom towel",
            quantity: 5,
            unit: "SET",
            unitPriceMinor: 200,
          },
        ],
      },
      {
        tableId: "tbl-procurement",
        orderTableId: "tbl-orders",
        orderLineTableId: "tbl-lines",
        updateRecord: vi.fn(),
        createRecord,
        state: "exported",
        version: 1,
        now: 1785250000000,
      },
    );

    expect(result).toEqual({
      synced: true,
      recordId: "rec-order",
      lineRecordIds: ["rec-line-1", "rec-line-2"],
    });
    expect(createRecord).toHaveBeenNthCalledWith(
      1,
      "tbl-orders",
      expect.objectContaining({
        PI编号: "PI-20260728-0002",
        选择产品SKU: ["rec-catalog-c01"],
      }),
    );
    expect(createRecord).toHaveBeenNthCalledWith(2, "tbl-lines", {
      明细编号: "PI-20260728-0002-01",
      关联订单: ["rec-order"],
      选择目录SKU: ["rec-catalog-c01"],
      SKU编号: "C01",
      产品简称: "Blue car towel",
      产品描述: "Blue car towel",
      颜色: "Blue",
      销售数量: 10,
      单位: "pcs",
      销售单价: 2.5,
      销售金额: 25,
      明细状态: "待确认",
    });
    expect(createRecord).toHaveBeenNthCalledWith(3, "tbl-lines", {
      明细编号: "PI-20260728-0002-02",
      关联订单: ["rec-order"],
      SKU编号: "CUSTOM-1",
      产品简称: "Custom towel",
      产品描述: "Custom towel",
      销售数量: 5,
      单位: "set",
      销售单价: 2,
      销售金额: 10,
      明细状态: "待确认",
    });
  });
});
