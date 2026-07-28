import { calculateTotals } from "./calculation";
import type { DocumentSnapshot, ValidationIssue } from "./types";

export function validatePresetLinkage(snapshot:DocumentSnapshot,bundle:{company:{id:string;company?:string;address?:string;phone?:string};payments:Array<{id:string}>;banks:Array<{id:string}>}):ValidationIssue[]{const issues:ValidationIssue[]=[];if(snapshot.sourceCompanyId&&snapshot.sourceCompanyId!==bundle.company.id)issues.push({field:"seller",message:"公司主体与单据不匹配"});if(snapshot.sourcePaymentId&&!bundle.payments.some(item=>item.id===snapshot.sourcePaymentId))issues.push({field:"payment",message:"所选付款条款不属于当前公司"});if(snapshot.showBank&&snapshot.sourceBankId&&!bundle.banks.some(item=>item.id===snapshot.sourceBankId))issues.push({field:"bank",message:"所选银行账户不属于当前公司"});if(snapshot.type==="PI"&&bundle.company.company!==undefined)issues.push(...validateFormalCompany(snapshot,{company:{company:bundle.company.company,address:bundle.company.address??"",phone:bundle.company.phone??""}}));return issues;}

export function validateFormalCompany(snapshot:DocumentSnapshot,bundle:{company:{company:string;address:string;phone:string}}):ValidationIssue[]{return snapshot.type==="PI"&&(!bundle.company.company.trim()||!bundle.company.address.trim()||!bundle.company.phone.trim())?[{field:"seller",message:"公司资料待完善"}]:[];}

export function validateForExport(snapshot: DocumentSnapshot): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if(snapshot.type==="PI")issues.push(...validateFormalCompany(snapshot,{company:{company:snapshot.seller.company,address:snapshot.seller.address,phone:snapshot.seller.phone??""}}));
  if (!snapshot.buyer.company.trim()) issues.push({ field: "buyer.company", message: "客户公司名称必填" });
  if (!snapshot.date) issues.push({ field: "date", message: "日期必填" });
  if (!snapshot.currency) issues.push({ field: "currency", message: "币种必填" });
  if (!snapshot.lines.length) issues.push({ field: "lines", message: "至少添加一个产品" });
  snapshot.lines.forEach((line, index) => {
    if (!line.productCode.trim()) issues.push({ field: `lines.${index}.productCode`, message: "产品编码必填" });
    if (!(line.quantity > 0)) issues.push({ field: `lines.${index}.quantity`, message: "数量必须大于零" });
    if (line.unitPriceMinor < 0) issues.push({ field: `lines.${index}.unitPriceMinor`, message: "单价不能为负数" });
  });
  if (snapshot.type === "PI" && snapshot.showBank && !snapshot.bank) issues.push({ field: "bank", message: "请选择银行账户" });
  try {
    const totals = calculateTotals(snapshot);
    if (JSON.stringify(totals) !== JSON.stringify(snapshot.totals)) issues.push({ field: "totals", message: "金额需要重新计算" });
  } catch (error) {
    issues.push({ field: "totals", message: error instanceof Error ? error.message : "金额无效" });
  }
  return issues;
}
