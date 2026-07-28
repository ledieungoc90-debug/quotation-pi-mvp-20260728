import { z } from "zod";

export const companyProfilePersistenceInput=z.object({
  internalName:z.string().trim().min(1).max(100),
  company:z.string().trim().min(1).max(200),
  address:z.string().trim().max(500),
  contact:z.string().trim().max(100).optional().default(""),
  phone:z.string().trim().max(100),
  email:z.string().trim().email().or(z.literal("")).optional().default(""),
  logoKey:z.string().trim().optional().nullable(),
});
export const companyProfileInput=companyProfilePersistenceInput.extend({
  address:z.string().trim().min(1).max(500),
  phone:z.string().trim().min(1).max(100),
});
export type CompanyProfileInput=z.input<typeof companyProfileInput>;
export type CompanyProfilePersistenceInput=z.input<typeof companyProfilePersistenceInput>;

export const companyPaymentInput=z.object({label:z.string().trim().min(1).max(100),body:z.string().trim().min(1).max(2000)});
export const companyBankInput=z.object({label:z.string().trim().min(1).max(100),accountName:z.string().trim().min(1),accountNumber:z.string().trim().min(1),swift:z.string().trim().min(1),bankName:z.string().trim().min(1),bankAddress:z.string().trim().optional().default(""),country:z.string().trim().optional().default(""),bankCode:z.string().trim().optional().default(""),branchCode:z.string().trim().optional().default("")});
