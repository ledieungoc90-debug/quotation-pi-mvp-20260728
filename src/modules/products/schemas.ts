import { z } from "zod";

export const productInput = z.object({
  code: z.string().trim().min(2).max(64).transform((v) => v.toUpperCase()),
  nameEn: z.string().trim().min(1).max(200),
  nameZh: z.string().trim().max(200).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
  category: z.string().trim().max(100).optional().default(""),
  unit: z.string().trim().min(1).max(20),
  imageKey: z.string().trim().optional().nullable(),
  referencePriceMinor: z.number().int().nonnegative().optional().nullable(),
  referenceCurrency: z.string().trim().length(3).optional().default("USD"),
  source: z.string().trim().max(255).optional().default(""),
  active: z.boolean().optional().default(true),
});
export type ProductInput = z.input<typeof productInput>;
