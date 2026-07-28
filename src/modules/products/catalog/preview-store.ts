import { randomUUID } from "node:crypto";
import type { CatalogPreview } from "./importer";

const previews = new Map<string, { preview: CatalogPreview; expiresAt: number }>();
const TTL = 30 * 60 * 1000;

export function storeCatalogPreview(preview: CatalogPreview) { const token = randomUUID(); previews.set(token, { preview, expiresAt: Date.now() + TTL }); return token; }
export function getCatalogPreview(token: string) { const entry = previews.get(token); if (!entry || entry.expiresAt < Date.now()) { previews.delete(token); throw new Error("导入预览已过期，请重新上传 PDF"); } return entry.preview; }
export function deleteCatalogPreview(token: string) { previews.delete(token); }
