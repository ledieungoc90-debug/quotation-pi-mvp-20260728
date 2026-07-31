import ExcelJS from "exceljs";
import { formatMoney } from "@/lib/money";
import type { DocumentSnapshot } from "../types";
import { formatLineSpecs } from "../line-specs";
import { readConfiguredExportImage } from "./image-reader";

export async function renderExcel(snapshot: DocumentSnapshot) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(snapshot.type === "PI" ? "PI" : "Quotation", { pageSetup: { paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  sheet.columns = [{ width: 12 }, { width: 8 }, { width: 35 }, { width: 18 }, { width: 12 }, { width: 20 }];
  sheet.mergeCells("A1:F1"); sheet.getCell("A1").value = snapshot.seller.company; sheet.getCell("A1").font = { bold: true, size: 18 }; sheet.getCell("A1").alignment = { horizontal: "center" };
  sheet.mergeCells("A2:F2"); sheet.getCell("A2").value = `${snapshot.seller.address}  TEL: ${snapshot.seller.phone ?? ""}  EMAIL: ${snapshot.seller.email ?? ""}`; sheet.getCell("A2").alignment = { horizontal: "center" };
  sheet.mergeCells("A4:F4"); sheet.getCell("A4").value = snapshot.type === "PI" ? "PROFORMA INVOICE" : "QUOTATION"; sheet.getCell("A4").font = { bold: true, size: 16 }; sheet.getCell("A4").alignment = { horizontal: "center" };
  sheet.mergeCells("A5:C5"); sheet.getCell("A5").value = snapshot.number;
  sheet.mergeCells("D5:F5"); sheet.getCell("D5").value = `DATE: ${snapshot.date}${snapshot.validUntil ? `  VALID UNTIL: ${snapshot.validUntil}` : ""}`; sheet.getCell("D5").alignment = { horizontal: "right" };
  sheet.mergeCells("A7:F7"); sheet.getCell("A7").value = `To Buyer: ${[snapshot.buyer.company, snapshot.buyer.address, snapshot.buyer.contact, snapshot.buyer.email, snapshot.buyer.phone, snapshot.buyer.country, snapshot.buyer.destination].filter(Boolean).join("  ")}`;
  sheet.addRow([]);
  const header = sheet.addRow(["Image", "No.", "Description of goods", `Unit ${snapshot.tradeTerm} Price ${snapshot.currency}`, "Qty", `Total Amount (${snapshot.currency})`]);
  header.font = { bold: true }; header.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  if (snapshot.seller.logoKey) { try { const image = await readConfiguredExportImage(snapshot.seller.logoKey); const id = workbook.addImage({ buffer: image.bytes as unknown as ExcelJS.Buffer, extension: image.excelExtension }); sheet.addImage(id, { tl: { col: 0, row: 0 }, ext: { width: 75, height: 38 } }); } catch {} }
  for (let index = 0; index < snapshot.lines.length; index += 1) {
    const line = snapshot.lines[index];
    const specText = formatLineSpecs(line).map((item) => `\n${item}`).join("");
    const row = sheet.addRow(["", index + 1, `${line.productCode}\n${line.description}${specText}`, formatMoney(line.unitPriceMinor), `${line.quantity} ${line.unit}`, formatMoney(Math.round(line.quantity * line.unitPriceMinor))]);
    row.height = 58; row.alignment = { vertical: "middle", wrapText: true };
    if (line.productImageKey) { try { const image = await readConfiguredExportImage(line.productImageKey); const id = workbook.addImage({ buffer: image.bytes as unknown as ExcelJS.Buffer, extension: image.excelExtension }); sheet.addImage(id, { tl: { col: 0.1, row: row.number - 0.9 }, ext: { width: 64, height: 64 } }); } catch { sheet.getCell(row.number, 1).value = "Image unavailable"; } }
  }
  sheet.addRow([]); sheet.addRow(["", "", "", "", "Subtotal", formatMoney(snapshot.totals.subtotalMinor)]); sheet.addRow(["", "", "", "", "Freight", formatMoney(snapshot.freightMinor)]);
  if (snapshot.otherFeesMinor) sheet.addRow(["", "", "", "", "Other fees", formatMoney(snapshot.otherFeesMinor)]);
  if (snapshot.discountMinor) sheet.addRow(["", "", "", "", "Discount", `-${formatMoney(snapshot.discountMinor)}`]);
  const total = sheet.addRow(["", "", "", "", "TOTAL AMOUNT", `${snapshot.currency} ${formatMoney(snapshot.totals.totalMinor)}`]); total.font = { bold: true };
  sheet.addRow(["Payment Term", snapshot.paymentNote || snapshot.paymentTerm]); sheet.addRow(["Delivery", snapshot.delivery]); if (snapshot.notes) sheet.addRow(["Notes", snapshot.notes]);
  if (snapshot.showBank && snapshot.bank) { sheet.addRow([]); sheet.addRow(["Account name", snapshot.bank.accountName]); sheet.addRow(["Account number", snapshot.bank.accountNumber]); sheet.addRow(["SWIFT/BIC", snapshot.bank.swift]); sheet.addRow(["Bank name", snapshot.bank.bankName]); sheet.addRow(["Bank address", snapshot.bank.bankAddress ?? ""]); sheet.addRow(["Country/Region", snapshot.bank.country ?? ""]); sheet.addRow(["Bank Code", snapshot.bank.bankCode ?? ""]); sheet.addRow(["Branch Code", snapshot.bank.branchCode ?? ""]); }
  sheet.eachRow((row) => row.eachCell((cell) => { cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } }; }));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
