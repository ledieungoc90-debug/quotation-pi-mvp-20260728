import { z } from "zod";
import type { DocumentSnapshot } from "./types";

const optionalTrimmed = z.string().trim().optional();
const money = z.number().int();

const party = z.object({
  company: z.string(),
  address: z.string(),
  contact: optionalTrimmed,
  email: optionalTrimmed,
  phone: optionalTrimmed,
  country: optionalTrimmed,
  destination: optionalTrimmed,
  logoKey: optionalTrimmed,
});

const line = z.object({
  productId: optionalTrimmed,
  productCode: z.string(),
  description: z.string(),
  quantity: z.number(),
  unit: z.string(),
  unitPriceMinor: money,
  productImageKey: optionalTrimmed,
  sourceId: optionalTrimmed,
  sourceRecordId: optionalTrimmed,
  sourceName: optionalTrimmed,
  color: optionalTrimmed,
  size: optionalTrimmed,
  gsm: optionalTrimmed,
  customization: optionalTrimmed,
});

const bank = z.object({
  accountName: z.string(),
  accountNumber: z.string(),
  swift: z.string(),
  bankName: z.string(),
  bankAddress: optionalTrimmed,
  country: optionalTrimmed,
  bankCode: optionalTrimmed,
  branchCode: optionalTrimmed,
});

export const draftPayloadSchema = z.object({
  type: z.enum(["QUOTATION", "PI"]),
  number: optionalTrimmed,
  date: z.string(),
  validUntil: optionalTrimmed,
  currency: z.string(),
  sourceCompanyId: optionalTrimmed,
  sourcePaymentId: optionalTrimmed,
  sourceBankId: optionalTrimmed,
  seller: party,
  buyer: party,
  lines: z.array(line),
  freightMinor: money,
  otherFeesMinor: money,
  discountMinor: money,
  tradeTerm: z.string(),
  paymentTerm: z.string(),
  paymentNote: z.string().optional(),
  delivery: z.string(),
  notes: z.string().optional(),
  showBank: z.boolean(),
  bank: bank.nullable(),
  feishu: z
    .object({
      procurementRecordId: z.string().min(1),
      productRecordIds: z.array(z.string()),
      sourcePiNumber: optionalTrimmed,
    })
    .optional(),
  productSourceId: optionalTrimmed,
  productSourceName: optionalTrimmed,
});

export type DraftPayload = Omit<DocumentSnapshot, "number" | "totals"> & {
  number?: string;
};

export const NUMBER_NOT_ALLOWED = "NUMBER_NOT_ALLOWED";
export const SOURCE_NOT_ALLOWED = "SOURCE_NOT_ALLOWED";

export function parseDraftPayload(
  raw: unknown,
  options: { isNew: boolean; allowedSourceIds: ReadonlySet<string> },
): DraftPayload {
  const payload = draftPayloadSchema.parse(raw);
  // 新建单据不接受客户端指定编号；唯一合法来源是飞书采购工单带入的 PI 号。
  if (options.isNew && payload.number && !payload.feishu?.procurementRecordId) {
    throw new Error(NUMBER_NOT_ALLOWED);
  }
  const sourceIds = new Set(
    [
      payload.productSourceId,
      ...payload.lines.map((item) => item.sourceId),
    ].filter((id): id is string => Boolean(id)),
  );
  for (const sourceId of sourceIds) {
    if (!options.allowedSourceIds.has(sourceId)) {
      throw new Error(SOURCE_NOT_ALLOWED);
    }
  }
  return payload as DraftPayload;
}
