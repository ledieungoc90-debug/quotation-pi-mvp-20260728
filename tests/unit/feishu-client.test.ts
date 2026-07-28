import { describe, expect, it, vi } from "vitest";
import {
  checkFeishuConnection,
  createFeishuClient,
  parseFeishuEnv,
} from "@/lib/feishu";

const validEnv = {
  FEISHU_APP_ID: "cli_test",
  FEISHU_APP_SECRET: "secret-test",
  FEISHU_BASE_APP_TOKEN: "base-test",
  FEISHU_PRODUCT_TABLE_ID: "tbl-products",
  FEISHU_ORDER_TABLE_ID: "tbl-orders",
  FEISHU_ORDER_LINE_TABLE_ID: "tbl-lines",
  FEISHU_PROCUREMENT_TABLE_ID: "tbl-procurement",
};

describe("parseFeishuEnv", () => {
  it("reports the exact missing configuration key", () => {
    expect(() =>
      parseFeishuEnv({ ...validEnv, FEISHU_APP_SECRET: undefined }),
    ).toThrow("FEISHU_APP_SECRET");
  });
});

describe("FeishuClient", () => {
  it("gets a tenant token and reads every page of Base records", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            tenant_access_token: "tenant-token",
            expire: 7200,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            data: {
              items: [{ record_id: "rec-1", fields: { SKU: "C01" } }],
              has_more: true,
              page_token: "page-2",
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            data: {
              items: [{ record_id: "rec-2", fields: { SKU: "C02" } }],
              has_more: false,
            },
          }),
          { status: 200 },
        ),
      );

    const client = createFeishuClient(parseFeishuEnv(validEnv), {
      fetch: fetchMock,
    });
    const records = await client.listAllRecords("tbl-products");

    expect(records).toEqual([
      { record_id: "rec-1", fields: { SKU: "C01" } },
      { record_id: "rec-2", fields: { SKU: "C02" } },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2]?.[0]).toContain("page_token=page-2");
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      headers: { Authorization: "Bearer tenant-token" },
    });
  });

  it("does not include credentials in API error messages", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ code: 999, msg: "permission denied" }), {
        status: 403,
      }),
    );
    const client = createFeishuClient(parseFeishuEnv(validEnv), {
      fetch: fetchMock,
    });

    await expect(client.listAllRecords("tbl-products")).rejects.toThrow(
      "Feishu API request failed",
    );
    await expect(client.listAllRecords("tbl-products")).rejects.not.toThrow(
      "secret-test",
    );
  });

  it("downloads a Base attachment using the app token", async () => {
    const imageBytes = new Uint8Array([1, 2, 3]);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            tenant_access_token: "tenant-token",
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(imageBytes, {
          status: 200,
          headers: { "Content-Type": "image/jpeg" },
        }),
      );
    const client = createFeishuClient(parseFeishuEnv(validEnv), {
      fetch: fetchMock,
    });

    const image = await client.downloadMedia("file-token");

    expect([...image.bytes]).toEqual([1, 2, 3]);
    expect(image.contentType).toBe("image/jpeg");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://open.feishu.cn/open-apis/drive/v1/medias/file-token/download",
    );
  });

  it("updates a Base record with generated PI data", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            tenant_access_token: "tenant-token",
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 0,
            data: { record: { record_id: "rec-order", fields: {} } },
          }),
        ),
      );
    const client = createFeishuClient(parseFeishuEnv(validEnv), {
      fetch: fetchMock,
    });

    await client.updateRecord("tbl-orders", "rec-order", {
      PI编号: "PI-20260728-0001",
      AI处理状态: "已生成",
    });

    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: "PUT",
      headers: {
        Authorization: "Bearer tenant-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fields: {
          PI编号: "PI-20260728-0001",
          AI处理状态: "已生成",
        },
      }),
    });
  });
});

describe("checkFeishuConnection", () => {
  it("creates a Base record and returns its record id", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ code: 0, tenant_access_token: "token" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: 0,
          data: { record: { record_id: "rec-new", fields: {} } },
        }),
      });
    const client = createFeishuClient(parseFeishuEnv(validEnv), {
      fetch: fetchMock as never,
    });

    await expect(
      client.createRecord("tbl-orders", { PI编号: "PI-1" }),
    ).resolves.toEqual({ record_id: "rec-new", fields: {} });
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining("/tables/tbl-orders/records"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ fields: { PI编号: "PI-1" } }),
      }),
    );
  });

  it("reports missing configuration without making a network request", async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const result = await checkFeishuConnection(
      { ...validEnv, FEISHU_APP_SECRET: undefined },
      { fetch: fetchMock },
    );

    expect(result).toEqual({
      configured: false,
      connected: false,
      error: "Missing or invalid Feishu configuration: FEISHU_APP_SECRET",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
