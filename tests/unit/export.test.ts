import { expect, it } from "vitest";
import { renderExcel } from "@/modules/documents/export/excel";
import { renderPdf } from "@/modules/documents/export/pdf";
import type { DocumentSnapshot } from "@/modules/documents/types";
import { createPrivateStorage } from "@/lib/storage";
import ExcelJS from "exceljs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const snapshot:DocumentSnapshot={type:"PI",number:"PI-20260716-0001",date:"2026-07-16",currency:"USD",seller:{company:"Seller Ltd",address:"Shenzhen",phone:"1"},buyer:{company:"Buyer Ltd",address:"London",destination:"Lagos"},lines:[{productCode:"BAG-001",description:"Bag organizer",quantity:2,unit:"PCS",unitPriceMinor:1000}],freightMinor:100,otherFeesMinor:0,discountMinor:0,totals:{subtotalMinor:2000,freightMinor:100,otherFeesMinor:0,discountMinor:0,totalMinor:2100},tradeTerm:"FOB",paymentTerm:"T/T",delivery:"15 days",showBank:false,bank:null};

it("renders readable Excel and PDF files from one snapshot", async()=>{
 const excel=await renderExcel(snapshot); const pdf=await renderPdf(snapshot);
 expect(excel.subarray(0,2).toString()).toBe("PK");
 expect(pdf.subarray(0,4).toString()).toBe("%PDF");
 expect(excel.length).toBeGreaterThan(3000); expect(pdf.length).toBeGreaterThan(1000);
});

it("preserves Chinese and accented seller text in exported PDF", async()=>{
 const unicodeSnapshot={...snapshot,seller:{...snapshot.seller,company:"维万进出口有限公司 José",address:"深圳市宝安区 Nº 8",email:"ventas@example.com"}};
 const pdf=await renderPdf(unicodeSnapshot);
 const document=await getDocument({data:new Uint8Array(pdf)}).promise;
 const page=await document.getPage(1);
 const content=await page.getTextContent();
 const text=content.items.map((item)=>("str" in item?item.str:"")).join(" ");
 expect(text).toContain("维万进出口有限公司");
 expect(text).toContain("深圳市宝安区 Nº 8");
 expect(text).toContain("José");
});

it("embeds quotation product images in PDF",async()=>{
 const storage=createPrivateStorage("./data/files");const key="products/pdf-test.png";await storage.put(key,Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64"));
 const quotation={...snapshot,type:"QUOTATION" as const,lines:[{...snapshot.lines[0],productImageKey:key}]};const pdf=await renderPdf(quotation);expect(pdf.toString("latin1")).toContain("/Subtype /Image");
});

it("embeds catalog product images in PI Excel and PDF",async()=>{
 const storage=createPrivateStorage("./data/files");const key="products/pi-image-test.png";await storage.put(key,Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64"));
 const pi={...snapshot,lines:[{...snapshot.lines[0],productImageKey:key}]};const [excel,pdf]=await Promise.all([renderExcel(pi),renderPdf(pi)]);const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(excel as unknown as ExcelJS.Buffer);expect(workbook.getWorksheet(1)?.getImages()).toHaveLength(1);expect(pdf.toString("latin1")).toContain("/Subtype /Image");
});

it("embeds the selected company logo in PI Excel and PDF",async()=>{
 const storage=createPrivateStorage("./data/files");const key="logos/export-test.png";await storage.put(key,Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64"));
 const withLogo={...snapshot,seller:{...snapshot.seller,logoKey:key}};const [excel,pdf]=await Promise.all([renderExcel(withLogo),renderPdf(withLogo)]);const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(excel as unknown as ExcelJS.Buffer);expect(workbook.getWorksheet(1)?.getImages()).toHaveLength(1);expect(pdf.toString("latin1")).toContain("/Subtype /Image");
});

it("includes the selected product color in PI Excel and PDF", async () => {
 const colored={...snapshot,lines:[{...snapshot.lines[0],color:"Blue"}]};
 const [excel,pdf]=await Promise.all([renderExcel(colored),renderPdf(colored)]);
 const workbook=new ExcelJS.Workbook();
 await workbook.xlsx.load(excel as unknown as ExcelJS.Buffer);
 expect(workbook.getWorksheet(1)?.getColumn(3).values.join("\n")).toContain("Color: Blue");
 const document=await getDocument({data:new Uint8Array(pdf)}).promise;
 const page=await document.getPage(1);
 const content=await page.getTextContent();
 expect(content.items.map((item)=>("str" in item?item.str:"")).join(" ")).toContain("Color: Blue");
});

it("includes manual specs (size/gsm/customization) in PI Excel and PDF", async () => {
 const specced={...snapshot,lines:[{...snapshot.lines[0],color:"Blue",size:"30X30",gsm:"380",customization:"Embroidered logo"}]};
 const [excel,pdf]=await Promise.all([renderExcel(specced),renderPdf(specced)]);
 const workbook=new ExcelJS.Workbook();
 await workbook.xlsx.load(excel as unknown as ExcelJS.Buffer);
 const column=workbook.getWorksheet(1)?.getColumn(3).values.join("\n");
 expect(column).toContain("Size: 30X30 / 380 GSM");
 expect(column).toContain("Custom: Embroidered logo");
 const document=await getDocument({data:new Uint8Array(pdf)}).promise;
 const page=await document.getPage(1);
 const content=await page.getTextContent();
 const text=content.items.map((item)=>("str" in item?item.str:"")).join(" ");
 expect(text).toContain("Size: 30X30 / 380 GSM");
 expect(text).toContain("Custom: Embroidered logo");
});
