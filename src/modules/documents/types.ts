export type DocumentType = "QUOTATION" | "PI";
export type Party = { company: string; address: string; contact?: string; email?: string; phone?: string; country?: string; destination?: string; logoKey?:string };
export type DocumentLine = { productId?: string; productCode: string; description: string; quantity: number; unit: string; unitPriceMinor: number; productImageKey?: string; sourceId?:string;sourceRecordId?:string;sourceName?:string;color?:string;size?:string;gsm?:string;customization?:string };
export type BankSnapshot = { accountName: string; accountNumber: string; swift: string; bankName: string; bankAddress?: string; country?: string; bankCode?: string; branchCode?: string };
export type DocumentTotals = { subtotalMinor: number; freightMinor: number; otherFeesMinor: number; discountMinor: number; totalMinor: number };
export type DocumentSnapshot = {
  type: DocumentType; number: string; date: string; validUntil?: string; currency: string; sourceCompanyId?:string; sourcePaymentId?:string; sourceBankId?:string;
  seller: Party; buyer: Party; lines: DocumentLine[];
  freightMinor: number; otherFeesMinor: number; discountMinor: number; totals: DocumentTotals;
  tradeTerm: string; paymentTerm: string; paymentNote?: string; delivery: string; notes?: string;
  showBank: boolean; bank: BankSnapshot | null;
  feishu?: { procurementRecordId: string; productRecordIds: string[]; sourcePiNumber?: string };
  productSourceId?:string;productSourceName?:string;
};
export type ValidationIssue = { field: string; message: string };
