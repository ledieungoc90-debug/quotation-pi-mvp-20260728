import { extname, resolve } from "node:path";
import { createFeishuClient, parseFeishuEnv } from "@/lib/feishu";
import { createPrivateStorage } from "@/lib/storage";

type ImageReaderDependencies = {
  storage: { read(key: string): Promise<Buffer> };
  downloadFeishuMedia(fileToken: string): Promise<{
    bytes: Uint8Array;
    contentType: string;
  }>;
};

function imageType(key: string, contentType?: string) {
  const png = contentType === "image/png" || extname(key).toLowerCase() === ".png";
  return {
    contentType: png ? "image/png" : "image/jpeg",
    excelExtension: png ? ("png" as const) : ("jpeg" as const),
  };
}

export async function readExportImage(
  key: string,
  dependencies: ImageReaderDependencies,
) {
  if (key.startsWith("feishu:")) {
    const fileToken = key.slice("feishu:".length);
    const remote = await dependencies.downloadFeishuMedia(fileToken);
    return {
      bytes: Buffer.from(remote.bytes),
      ...imageType(key, remote.contentType),
    };
  }

  return {
    bytes: await dependencies.storage.read(key),
    ...imageType(key),
  };
}

export async function readConfiguredExportImage(key: string) {
  const storage = createPrivateStorage(
    resolve(
      /* turbopackIgnore: true */
      process.env.PRIVATE_STORAGE_DIR ?? "./data/files",
    ),
  );
  return readExportImage(key, {
    storage,
    async downloadFeishuMedia(fileToken) {
      const config = parseFeishuEnv(process.env);
      return createFeishuClient(config).downloadMedia(fileToken);
    },
  });
}
