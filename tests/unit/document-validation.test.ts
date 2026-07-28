import { expect, it } from "vitest";
import { validateForExport, validatePresetLinkage } from "@/modules/documents/validation";
import type { DocumentSnapshot } from "@/modules/documents/types";

const base: DocumentSnapshot = {
  type: "PI", number: "PI-20260716-0001", date: "2026-07-16", currency: "USD",
  seller: { company: "Seller Ltd", address: "Shenzhen", phone: "1" },
  buyer: { company: "Buyer Ltd", address: "London" },
  lines: [{ productCode: "BAG-001", description: "Bag", quantity: 2, unit: "PCS", unitPriceMinor: 1000 }],
  freightMinor: 100, otherFeesMinor: 0, discountMinor: 0,
  totals: { subtotalMinor: 2000, freightMinor: 100, otherFeesMinor: 0, discountMinor: 0, totalMinor: 2100 },
  tradeTerm: "FOB", paymentTerm: "T/T", delivery: "15 days", showBank: false, bank: null,
};

it("accepts a complete PI and conditionally requires bank details", () => {
  expect(validateForExport(base)).toEqual([]);
  expect(validateForExport({ ...base, showBank: true }).map((x) => x.field)).toContain("bank");
});

it("allows an early-stage PI when seller address and phone are incomplete", () => {
  const snapshot: DocumentSnapshot = {
    ...base,
    seller: { company: "Seller Ltd", address: "", phone: "" },
  };
  expect(validateForExport(snapshot)).toEqual([]);
});

it("accepts product images in PI snapshots", () => {
  const snapshot = { ...base, lines: [{ ...base.lines[0], productImageKey: "x.png" }] };
  expect(validateForExport(snapshot)).toEqual([]);
});

it("accepts an optional product library reference in a PI line snapshot", () => {
  const snapshot: DocumentSnapshot = { ...base, lines: [{ ...base.lines[0], productId: "product-a-001" }] };
  expect(validateForExport(snapshot)).toEqual([]);
  expect(snapshot.lines[0].productId).toBe("product-a-001");
});

it("rejects payment and bank presets from another company", () => {
  const snapshot={...base,sourceCompanyId:"alpha",sourcePaymentId:"beta-payment",sourceBankId:"beta-bank",showBank:true,bank:{accountName:"Beta",accountNumber:"1",swift:"B",bankName:"Beta Bank"}};
  const issues=validatePresetLinkage(snapshot,{company:{id:"alpha"},payments:[{id:"alpha-payment"}],banks:[{id:"alpha-bank"}]});
  expect(issues).toContainEqual({field:"payment",message:"所选付款条款不属于当前公司"});
  expect(issues).toContainEqual({field:"bank",message:"所选银行账户不属于当前公司"});
});
