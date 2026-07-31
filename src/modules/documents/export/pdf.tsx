import React from "react";
import { Document, Font, Image as PdfImage, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { resolve } from "node:path";
import { formatMoney } from "@/lib/money";
import type { DocumentSnapshot } from "../types";
import { formatLineSpecs } from "../line-specs";
import { readConfiguredExportImage } from "./image-reader";

const pdfFontPath=resolve(/* turbopackIgnore: true */ process.cwd(),"public/fonts/NotoSansSC-Pdf.ttf");
Font.register({family:"NotoSansCJK",fonts:[{src:pdfFontPath,fontWeight:400},{src:pdfFontPath,fontWeight:700}]});

const styles = StyleSheet.create({ page:{padding:32,fontSize:9,fontFamily:"NotoSansCJK"},center:{textAlign:"center",marginBottom:6,lineHeight:1.35},title:{fontSize:16,fontWeight:700},row:{flexDirection:"row",borderBottom:"1 solid #333",borderLeft:"1 solid #333"},cell:{padding:6,borderRight:"1 solid #333",flex:1},imageCell:{padding:3,borderRight:"1 solid #333",width:58},image:{width:50,height:50,objectFit:"contain"},head:{fontWeight:700,backgroundColor:"#eee"},right:{textAlign:"right",marginTop:10},block:{marginTop:12} });

export async function renderPdf(snapshot: DocumentSnapshot) {
  const toDataUrl = async (key?: string) => { if (!key) return null; try { const image = await readConfiguredExportImage(key); return `data:${image.contentType};base64,${image.bytes.toString("base64")}`; } catch { return null; } };
  const logo = await toDataUrl(snapshot.seller.logoKey);
  const images = await Promise.all(snapshot.lines.map((line) => toDataUrl(line.productImageKey)));
  const rows = snapshot.lines.map((line, index) => React.createElement(View, { style: styles.row, key: index },
    React.createElement(View, { style: styles.imageCell }, images[index] ? React.createElement(PdfImage, { style: styles.image, src: images[index]! }) : React.createElement(Text, null, "No image")),
    React.createElement(Text, { style: styles.cell }, String(index + 1)),
    React.createElement(Text, { style: { ...styles.cell, flex: 3 } }, `${line.productCode} ${line.description}${formatLineSpecs(line).map((item) => `\n${item}`).join("")}`),
    React.createElement(Text, { style: styles.cell }, formatMoney(line.unitPriceMinor)),
    React.createElement(Text, { style: styles.cell }, String(line.quantity)),
    React.createElement(Text, { style: styles.cell }, formatMoney(Math.round(line.quantity * line.unitPriceMinor))),
  ));
  const doc = React.createElement(Document, null, React.createElement(Page, { size: "A4", style: styles.page },
    logo ? React.createElement(PdfImage, { style: { width: 90, height: 45, objectFit: "contain", alignSelf: "center", marginBottom: 5 }, src: logo }) : null,
    React.createElement(Text, { style: [styles.center, styles.title] }, snapshot.seller.company),
    React.createElement(Text, { style: styles.center }, `${snapshot.seller.address} TEL: ${snapshot.seller.phone ?? ""} EMAIL: ${snapshot.seller.email ?? ""}`),
    React.createElement(Text, { style: [styles.center, styles.title] }, snapshot.type === "PI" ? "PROFORMA INVOICE" : "QUOTATION"),
    React.createElement(Text, null, snapshot.number), React.createElement(Text, null, `DATE: ${snapshot.date}${snapshot.validUntil ? `  VALID UNTIL: ${snapshot.validUntil}` : ""}`),
    React.createElement(Text, { style: styles.block }, `To Buyer: ${[snapshot.buyer.company,snapshot.buyer.address,snapshot.buyer.contact,snapshot.buyer.email,snapshot.buyer.phone,snapshot.buyer.country,snapshot.buyer.destination].filter(Boolean).join("  ")}`),
    React.createElement(View, { style: [styles.row, styles.block] }, React.createElement(Text, { style: [styles.imageCell,styles.head] }, "Image"), React.createElement(Text, { style: [styles.cell,styles.head] }, "No."), React.createElement(Text, { style: [styles.cell,styles.head,{flex:3}] }, "Description of goods"), React.createElement(Text, { style: [styles.cell,styles.head] }, `Unit ${snapshot.tradeTerm} Price`), React.createElement(Text, { style: [styles.cell,styles.head] }, "Qty"), React.createElement(Text, { style: [styles.cell,styles.head] }, "Total Amount")),
    ...rows,
    React.createElement(Text, { style: styles.right }, `Subtotal: ${formatMoney(snapshot.totals.subtotalMinor)}`), React.createElement(Text, { style: styles.right }, `Freight: ${formatMoney(snapshot.freightMinor)}`),
    snapshot.otherFeesMinor ? React.createElement(Text, { style: styles.right }, `Other fees: ${formatMoney(snapshot.otherFeesMinor)}`) : null,
    snapshot.discountMinor ? React.createElement(Text, { style: styles.right }, `Discount: -${formatMoney(snapshot.discountMinor)}`) : null,
    React.createElement(Text, { style: styles.right }, `TOTAL AMOUNT (${snapshot.currency}): ${formatMoney(snapshot.totals.totalMinor)}`),
    React.createElement(Text, { style: styles.block }, `Payment Term: ${snapshot.paymentNote || snapshot.paymentTerm}`), React.createElement(Text, null, `Delivery: ${snapshot.delivery}`), snapshot.notes ? React.createElement(Text, null, `Notes: ${snapshot.notes}`) : null,
    snapshot.showBank && snapshot.bank ? React.createElement(View, { style: styles.block }, React.createElement(Text,null,`Account name: ${snapshot.bank.accountName}`),React.createElement(Text,null,`Account number: ${snapshot.bank.accountNumber}`),React.createElement(Text,null,`SWIFT/BIC: ${snapshot.bank.swift}`),React.createElement(Text,null,`Bank name: ${snapshot.bank.bankName}`),React.createElement(Text,null,`Bank address: ${snapshot.bank.bankAddress??""}`),React.createElement(Text,null,`Country/Region: ${snapshot.bank.country??""}`),React.createElement(Text,null,`Bank Code: ${snapshot.bank.bankCode??""}`),React.createElement(Text,null,`Branch Code: ${snapshot.bank.branchCode??""}`)) : null,
  ));
  return Buffer.from(await renderToBuffer(doc));
}
