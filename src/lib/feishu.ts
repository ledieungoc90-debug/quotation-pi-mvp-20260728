import { z } from "zod";

const feishuEnvSchema = z.object({
  FEISHU_APP_ID: z.string().min(1),
  FEISHU_APP_SECRET: z.string().min(1),
  FEISHU_BASE_APP_TOKEN: z.string().min(1),
  FEISHU_PRODUCT_TABLE_ID: z.string().min(1),
  FEISHU_ORDER_TABLE_ID: z.string().min(1),
  FEISHU_ORDER_LINE_TABLE_ID: z.string().min(1),
  FEISHU_PROCUREMENT_TABLE_ID: z.string().min(1),
});

export type FeishuConfig = z.infer<typeof feishuEnvSchema>;

export type FeishuBaseRecord = {
  record_id: string;
  fields: Record<string, unknown>;
};

type FeishuClientOptions = {
  fetch?: typeof fetch;
};

type FeishuResponse = {
  code: number;
  msg?: string;
};

export function parseFeishuEnv(
  input: Record<string, string | undefined>,
): FeishuConfig {
  const result = feishuEnvSchema.safeParse(input);
  if (!result.success) {
    const missingKeys = result.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean)
      .join(", ");
    throw new Error(`Missing or invalid Feishu configuration: ${missingKeys}`);
  }
  return result.data;
}

export function createFeishuClient(
  config: FeishuConfig,
  options: FeishuClientOptions = {},
) {
  const request = options.fetch ?? fetch;
  let tokenPromise: Promise<string> | undefined;

  async function getTenantAccessToken() {
    tokenPromise ??= (async () => {
      const response = await request(
        "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            app_id: config.FEISHU_APP_ID,
            app_secret: config.FEISHU_APP_SECRET,
          }),
        },
      );
      const payload = (await response.json()) as FeishuResponse & {
        tenant_access_token?: string;
      };
      if (
        !response.ok ||
        payload.code !== 0 ||
        !payload.tenant_access_token
      ) {
        throw new Error(
          `Feishu API request failed: tenant token (${payload.code})`,
        );
      }
      return payload.tenant_access_token;
    })();
    return tokenPromise;
  }

  async function listAllRecords(tableId: string) {
    const token = await getTenantAccessToken();
    const records: FeishuBaseRecord[] = [];
    let pageToken: string | undefined;

    do {
      const url = new URL(
        `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(config.FEISHU_BASE_APP_TOKEN)}/tables/${encodeURIComponent(tableId)}/records`,
      );
      url.searchParams.set("page_size", "500");
      if (pageToken) {
        url.searchParams.set("page_token", pageToken);
      }

      const response = await request(url.toString(), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await response.json()) as FeishuResponse & {
        data?: {
          items?: FeishuBaseRecord[];
          has_more?: boolean;
          page_token?: string;
        };
      };
      if (!response.ok || payload.code !== 0 || !payload.data) {
        throw new Error(
          `Feishu API request failed: list Base records (${payload.code})`,
        );
      }

      records.push(...(payload.data.items ?? []));
      pageToken = payload.data.has_more
        ? payload.data.page_token
        : undefined;
    } while (pageToken);

    return records;
  }

  async function downloadMedia(fileToken: string) {
    const token = await getTenantAccessToken();
    const response = await request(
      `https://open.feishu.cn/open-apis/drive/v1/medias/${encodeURIComponent(fileToken)}/download`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) {
      throw new Error(
        `Feishu API request failed: download media (${response.status})`,
      );
    }
    return {
      bytes: new Uint8Array(await response.arrayBuffer()),
      contentType:
        response.headers.get("Content-Type") ?? "application/octet-stream",
    };
  }

  async function updateRecord(
    tableId: string,
    recordId: string,
    fields: Record<string, unknown>,
  ) {
    const token = await getTenantAccessToken();
    const response = await request(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(config.FEISHU_BASE_APP_TOKEN)}/tables/${encodeURIComponent(tableId)}/records/${encodeURIComponent(recordId)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fields }),
      },
    );
    const payload = (await response.json()) as FeishuResponse;
    if (!response.ok || payload.code !== 0) {
      throw new Error(
        `Feishu API request failed: update Base record (${payload.code})`,
      );
    }
  }

  async function deleteRecord(tableId: string, recordId: string) {
    const token = await getTenantAccessToken();
    const response = await request(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(config.FEISHU_BASE_APP_TOKEN)}/tables/${encodeURIComponent(tableId)}/records/${encodeURIComponent(recordId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    const payload = (await response.json()) as FeishuResponse;
    if (!response.ok || payload.code !== 0) {
      throw new Error(
        `Feishu API request failed: delete Base record (${payload.code})`,
      );
    }
  }

  async function createRecord(
    tableId: string,
    fields: Record<string, unknown>,
  ) {
    const token = await getTenantAccessToken();
    const response = await request(
      `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(config.FEISHU_BASE_APP_TOKEN)}/tables/${encodeURIComponent(tableId)}/records`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fields }),
      },
    );
    const payload = (await response.json()) as FeishuResponse & {
      data?: { record?: FeishuBaseRecord };
    };
    if (!response.ok || payload.code !== 0 || !payload.data?.record) {
      throw new Error(
        `Feishu API request failed: create Base record (${payload.code})`,
      );
    }
    return payload.data.record;
  }

  return {
    getTenantAccessToken,
    listAllRecords,
    downloadMedia,
    updateRecord,
    createRecord,
    deleteRecord,
  };
}

export async function checkFeishuConnection(
  input: Record<string, string | undefined>,
  options: FeishuClientOptions = {},
) {
  try {
    const config = parseFeishuEnv(input);
    const client = createFeishuClient(config, options);
    const records = await client.listAllRecords(config.FEISHU_PRODUCT_TABLE_ID);
    return {
      configured: true as const,
      connected: true as const,
      productRecordCount: records.length,
    };
  } catch (error) {
    return {
      configured: false as const,
      connected: false as const,
      error: error instanceof Error ? error.message : "Unknown Feishu error",
    };
  }
}
