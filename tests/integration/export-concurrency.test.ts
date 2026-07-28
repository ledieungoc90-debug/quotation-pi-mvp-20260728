import { beforeEach, expect, it, vi } from "vitest";
import { resolve } from "node:path";

const storageControl=vi.hoisted(()=>({
  blockNextDocumentPut:false,
  entered:undefined as (()=>void)|undefined,
  release:undefined as Promise<void>|undefined,
  failNextPdfPut:false,
  throwOnDelete:false,
}));

vi.mock("@/lib/storage",async(importOriginal)=>{
  const actual=await importOriginal<typeof import("@/lib/storage")>();
  return{
    ...actual,
    createPrivateStorage(rootDirectory:string){
      const storage=actual.createPrivateStorage(rootDirectory);
      return{
        ...storage,
        async put(key:string,bytes:Buffer){
          if(key.startsWith("documents/")&&storageControl.blockNextDocumentPut){
            storageControl.blockNextDocumentPut=false;
            storageControl.entered?.();
            await storageControl.release;
          }
          if(key.startsWith("documents/")&&key.endsWith(".pdf")&&storageControl.failNextPdfPut){
            storageControl.failNextPdfPut=false;
            throw new Error("simulated pdf write failure");
          }
          return storage.put(key,bytes);
        },
        async delete(key:string){
          if(key.startsWith("documents/")&&storageControl.throwOnDelete)throw new Error("simulated delete failure");
          return storage.delete(key);
        },
      };
    },
  };
});

import { sqlite } from "@/db/client";
import { createPrivateStorage } from "@/lib/storage";
import { exportDocument, listVersions, readVersionFile } from "@/modules/documents/export/service";
import { getDocument, saveDraft } from "@/modules/documents/service";
import { saveCompanyProfile, saveIncompleteCompanyProfile } from "@/modules/settings/company-service";

beforeEach(()=>{
  storageControl.blockNextDocumentPut=false;
  storageControl.entered=undefined;
  storageControl.release=undefined;
  storageControl.failNextPdfPut=false;
  storageControl.throwOnDelete=false;
});

it("hides a pending export until both files are durable",async()=>{
  const draft=saveDraft(basePi());
  let release!:()=>void;
  storageControl.release=new Promise<void>((resolve)=>{release=resolve;});
  const entered=new Promise<void>((resolve)=>{storageControl.entered=resolve;});
  storageControl.blockNextDocumentPut=true;

  const exporting=exportDocument(draft.id);
  await entered;

  expect(listVersions(draft.id)).toEqual([]);
  await expect(readVersionFile(draft.id,1,"xlsx")).rejects.toThrow("Version not found");
  release();
  await exporting;
  expect(listVersions(draft.id)).toHaveLength(1);
});

it("recovers a stale pending reservation before allocating the next version",async()=>{
  const draft=saveDraft(basePi());
  sqlite.prepare("INSERT INTO document_versions (id,document_id,version,snapshot_json,excel_key,pdf_key,created_at,status) VALUES (?,?,?,?,?,?,?,'PENDING')").run(
    crypto.randomUUID(),draft.id,1,JSON.stringify(draft.snapshot),`documents/${draft.id}/stale.xlsx`,`documents/${draft.id}/stale.pdf`,"2000-01-01T00:00:00.000Z",
  );

  const result=await exportDocument(draft.id);

  expect(result.version).toBe(1);
  expect(sqlite.prepare("SELECT COUNT(*) count FROM document_versions WHERE document_id=? AND status='PENDING'").get(draft.id)).toEqual({count:0});
});

it("does not delete files when a stale reservation becomes ready before cleanup claims it",async()=>{
  const draft=saveDraft(basePi());
  const reservationId=crypto.randomUUID();
  const excelKey=`documents/${draft.id}/stale-race.xlsx`;
  const pdfKey=`documents/${draft.id}/stale-race.pdf`;
  const storage=createPrivateStorage(resolve(process.env.PRIVATE_STORAGE_DIR??"./data/files"));
  await storage.put(excelKey,Buffer.from("excel"));
  await storage.put(pdfKey,Buffer.from("pdf"));
  sqlite.prepare("INSERT INTO document_versions (id,document_id,version,snapshot_json,excel_key,pdf_key,created_at,status) VALUES (?,?,?,?,?,?,?,'PENDING')").run(
    reservationId,draft.id,1,JSON.stringify(draft.snapshot),excelKey,pdfKey,"2000-01-01T00:00:00.000Z",
  );
  const originalPrepare=sqlite.prepare.bind(sqlite);
  let transitioned=false;
  const prepareSpy=vi.spyOn(sqlite,"prepare").mockImplementation(((sql:string)=>{
    const statement=originalPrepare(sql);
    if(!transitioned&&sql.startsWith("DELETE FROM document_versions WHERE id=? AND status='PENDING'")){
      return new Proxy(statement,{get(target,property,receiver){
        if(property!=="run")return Reflect.get(target,property,receiver);
        return (...args:unknown[])=>{
          transitioned=true;
          originalPrepare("UPDATE document_versions SET status='READY' WHERE id=?").run(reservationId);
          return statement.run(...args);
        };
      }});
    }
    return statement;
  }) as typeof sqlite.prepare);

  try{
    await exportDocument(draft.id);
  }finally{
    prepareSpy.mockRestore();
  }

  expect(transitioned).toBe(true);
  await expect(readVersionFile(draft.id,1,"xlsx")).resolves.toEqual(Buffer.from("excel"));
  await expect(readVersionFile(draft.id,1,"pdf")).resolves.toEqual(Buffer.from("pdf"));
});

it("removes its reservation even when file cleanup throws",async()=>{
  const draft=saveDraft(basePi());
  storageControl.failNextPdfPut=true;
  storageControl.throwOnDelete=true;

  await expect(exportDocument(draft.id)).rejects.toThrow("simulated pdf write failure");

  expect(sqlite.prepare("SELECT COUNT(*) count FROM document_versions WHERE document_id=?").get(draft.id)).toEqual({count:0});
});

it("does not mark a newer draft exported when save races with export",async()=>{
  const draft=saveDraft(basePi());
  let release!:()=>void;
  storageControl.release=new Promise<void>((resolve)=>{release=resolve;});
  const entered=new Promise<void>((resolve)=>{storageControl.entered=resolve;});
  storageControl.blockNextDocumentPut=true;
  const exporting=exportDocument(draft.id);
  await entered;

  saveDraft({...basePi(),lines:[{...basePi().lines[0],unitPriceMinor:200}]},draft.id);
  release();
  await exporting;

  expect(getDocument(draft.id)?.status).toBe("DRAFT");
});

it("creates immutable paired versions", async()=>{const base={type:"PI" as const,date:"2026-07-16",currency:"USD",seller:{company:"Seller",address:"SZ",phone:"1"},buyer:{company:"Buyer",address:"UK"},lines:[{productCode:"P1",description:"Product",quantity:1,unit:"PCS",unitPriceMinor:100}],freightMinor:0,otherFeesMinor:0,discountMinor:0,tradeTerm:"FOB",paymentTerm:"T/T",delivery:"10 days",showBank:false,bank:null};const d=saveDraft(base);const a=await exportDocument(d.id);const b=await exportDocument(d.id);expect(a.version).toBe(1);expect(b.version).toBe(2);expect(a.excelKey).not.toBe(b.excelKey);expect(a.pdfKey).not.toBe(b.pdfKey);saveDraft({...base,lines:[{...base.lines[0],unitPriceMinor:200}]},d.id);expect(getDocument(d.id)?.status).toBe("DRAFT");});

it("allocates distinct durable versions for concurrent exports", async()=>{
  const draft=saveDraft(basePi());
  const exports=await Promise.all([exportDocument(draft.id),exportDocument(draft.id)]);
  expect(exports.map((item)=>item.version).sort()).toEqual([1,2]);
  expect(new Set(exports.map((item)=>item.excelKey))).toHaveLength(2);
  expect(new Set(exports.map((item)=>item.pdfKey))).toHaveLength(2);
  await expect(readVersionFile(draft.id,1,"xlsx")).resolves.toBeInstanceOf(Buffer);
  await expect(readVersionFile(draft.id,1,"pdf")).resolves.toBeInstanceOf(Buffer);
  await expect(readVersionFile(draft.id,2,"xlsx")).resolves.toBeInstanceOf(Buffer);
  await expect(readVersionFile(draft.id,2,"pdf")).resolves.toBeInstanceOf(Buffer);
});

it("rejects formal PI export when the current source company is incomplete", async()=>{
  const companyId=saveIncompleteCompanyProfile({internalName:`Panvetor-${crypto.randomUUID()}`,company:"Panvetor"});
  const draft=saveDraft({type:"PI",date:"2026-07-16",currency:"USD",sourceCompanyId:companyId,seller:{company:"Panvetor",address:"",phone:""},buyer:{company:"Buyer",address:"UK"},lines:[{productCode:"P1",description:"Product",quantity:1,unit:"PCS",unitPriceMinor:100}],freightMinor:0,otherFeesMinor:0,discountMinor:0,tradeTerm:"FOB",paymentTerm:"",delivery:"10 days",showBank:false,bank:null});
  await expect(exportDocument(draft.id)).rejects.toMatchObject({message:"Document is incomplete",issues:expect.arrayContaining([expect.objectContaining({field:"seller"})])});
  expect(getDocument(draft.id)?.status).toBe("DRAFT");
});

it("rejects a PI with an incomplete seller even without a source company id",async()=>{
  const draft=saveDraft({...basePi(),seller:{company:"Legacy",address:"",phone:""}});
  await expect(exportDocument(draft.id)).rejects.toMatchObject({issues:expect.arrayContaining([expect.objectContaining({field:"seller"})])});
});

it("exports a complete legacy PI without a source company id",async()=>{
  const draft=saveDraft(basePi());
  await expect(exportDocument(draft.id)).resolves.toMatchObject({version:1});
});

it("exports PI for a complete bound company without payment or bank presets",async()=>{
  const companyId=saveCompanyProfile({internalName:`Complete-${crypto.randomUUID()}`,company:"Complete",address:"SZ",phone:"1",contact:"",email:""});
  const draft=saveDraft({...basePi(),sourceCompanyId:companyId});
  await expect(exportDocument(draft.id)).resolves.toMatchObject({version:1});
});

function basePi(){return {type:"PI" as const,date:"2026-07-16",currency:"USD",seller:{company:"Legacy",address:"SZ",phone:"1"},buyer:{company:"Buyer",address:"UK"},lines:[{productCode:"P1",description:"Product",quantity:1,unit:"PCS",unitPriceMinor:100}],freightMinor:0,otherFeesMinor:0,discountMinor:0,tradeTerm:"FOB",paymentTerm:"",delivery:"10 days",showBank:false,bank:null};}
