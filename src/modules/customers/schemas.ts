import { z } from "zod";

export const customerInput = z.object({
  company: z.string().trim().min(1).max(200), address: z.string().trim().min(1).max(500),
  contact: z.string().trim().max(120).optional().default(""), email: z.string().trim().optional().default(""),
  phone: z.string().trim().max(80).optional().default(""), country: z.string().trim().max(120).optional().default(""),
  destination: z.string().trim().max(200).optional().default(""),
});
export type CustomerInput = z.input<typeof customerInput>;
