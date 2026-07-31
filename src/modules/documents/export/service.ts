import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { migrate, sqlite } from "@/db/client";
import { createPrivateStorage } from "@/lib/storage";
import { getDocument, getDocumentFeishuOrder, setDocumentFeishuOrder, setDocumentFeishuSyncState } from "../service";
import type { DocumentSnapshot } from "../types";
import { validateForExport, validatePresetLinkage } from "../validation";
import { getCompanyPresetBundle } from "@/modules/settings/company-service";
import { renderExcel } from "./excel";
import { renderPdf } from "./pdf";
import { renderPdfFirstPagePreview } from "./pdf-preview";
import { syncConfiguredDocumentToFeishu } from "@/modules/orders/sync";

const storage=createPrivateStorage(resolve(/* turbopackIgnore: true */ process.env.PRIVATE_STORAGE_DIR??"./data/files"));
type Reservation={id:string;excelKey:string;pdfKey:string;previewKey?:string};
export const EXPORTED_PREVIEW_REVISION=2;

function previewKeyFromPdfKey(pdfKey:string){
  return pdfKey.endsWith(".pdf")?`${pdfKey.slice(0,-4)}.preview-v${EXPORTED_PREVIEW_REVISION}.png`:`${pdfKey}.preview-v${EXPORTED_PREVIEW_REVISION}.png`;
}

async function removeReservation(reservation:Reservation,createdBefore?:string){
  const result=createdBefore
    ?sqlite.prepare("DELETE FROM document_versions WHERE id=? AND status='PENDING' AND created_at<=?").run(reservation.id,createdBefore)
    :sqlite.prepare("DELETE FROM document_versions WHERE id=? AND status='PENDING'").run(reservation.id);
  if(result.changes===1)await Promise.allSettled([storage.delete(reservation.excelKey),storage.delete(reservation.pdfKey),storage.delete(reservation.previewKey??previewKeyFromPdfKey(reservation.pdfKey))]);
}

async function cleanupStaleReservations(documentId:string){
  const cutoff=new Date(Date.now()-60*60*1000).toISOString();
  const stale=sqlite.prepare("SELECT id,excel_key excelKey,pdf_key pdfKey FROM document_versions WHERE document_id=? AND status='PENDING' AND created_at<?").all(documentId,cutoff) as Reservation[];
  for(const reservation of stale)await removeReservation(reservation,cutoff);
}

export async function syncExportedSnapshotToFeishu(id:string,snapshot:DocumentSnapshot,version:number){
  try{
    const sync:{synced:boolean;recordId?:string;lineRecordIds?:string[]}=await syncConfiguredDocumentToFeishu(snapshot,"exported",version,getDocumentFeishuOrder(id));
    if(sync.synced){
      if(sync.recordId)setDocumentFeishuOrder(id,sync.recordId,sync.lineRecordIds??[]);
      setDocumentFeishuSyncState(id,"SYNCED");
      return true;
    }
    setDocumentFeishuSyncState(id,"FAILED","飞书同步未执行：订单表配置不完整");
    return false;
  }catch(error){
    setDocumentFeishuSyncState(id,"FAILED",error instanceof Error?error.message:"飞书同步失败");
    return false;
  }
}

export function collectExportIssues(snapshot:DocumentSnapshot){
  const issues=validateForExport(snapshot);
  if(snapshot.sourceCompanyId){try{issues.push(...validatePresetLinkage(snapshot,getCompanyPresetBundle(snapshot.sourceCompanyId)))}catch{issues.push({field:"seller",message:"所选公司主体不存在"})}}
  return issues;
}

export async function exportDocument(id:string){
  migrate();
  await cleanupStaleReservations(id);
  const d=getDocument(id);
  if(!d)throw new Error("Document not found");
  const issues=collectExportIssues(d.snapshot);
  if(issues.length)throw Object.assign(new Error("Document is incomplete"),{issues});

  const [excel,pdf]=await Promise.all([renderExcel(d.snapshot),renderPdf(d.snapshot)]);
  const preview=await renderPdfFirstPagePreview(pdf);
  const exportId=randomUUID();
  const now=new Date().toISOString();
  const reservation=sqlite.transaction(()=>{
    const row=sqlite.prepare("SELECT COALESCE(MAX(version),0) value FROM document_versions WHERE document_id=?").get(id) as {value:number};
    const version=row.value+1;
    const stem=`documents/${id}/v${version}-${exportId}`;
    const excelKey=`${stem}.xlsx`,pdfKey=`${stem}.pdf`;
    sqlite.prepare("INSERT INTO document_versions (id,document_id,version,snapshot_json,excel_key,pdf_key,created_at,status) VALUES (?,?,?,?,?,?,?,'PENDING')").run(exportId,id,version,d.snapshot_json,excelKey,pdfKey,now);
    return{version,excelKey,pdfKey,previewKey:previewKeyFromPdfKey(pdfKey)};
  })();

  try{
    await storage.put(reservation.excelKey,excel);
    await storage.put(reservation.pdfKey,pdf);
    await storage.put(reservation.previewKey,preview);
    sqlite.transaction(()=>{
      sqlite.prepare("UPDATE document_versions SET status='READY' WHERE id=? AND status='PENDING'").run(exportId);
      sqlite.prepare("UPDATE documents SET status='EXPORTED',updated_at=? WHERE id=? AND status=? AND updated_at=? AND snapshot_json=?").run(now,id,d.status,d.updated_at,d.snapshot_json);
    })();
    // 只有 PI 参与飞书订单协作；报价单导出不得创建飞书订单记录。
    const feishuSynced=d.snapshot.type==="PI"?await syncExportedSnapshotToFeishu(id,d.snapshot,reservation.version):false;
    return {...reservation,feishuSynced};
  }catch(e){
    await removeReservation({id:exportId,excelKey:reservation.excelKey,pdfKey:reservation.pdfKey,previewKey:reservation.previewKey});
    throw e;
  }
}
export function listVersions(id:string){migrate();return sqlite.prepare("SELECT version,excel_key,pdf_key,created_at FROM document_versions WHERE document_id=? AND status='READY' ORDER BY version DESC").all(id) as Array<{version:number;excel_key:string;pdf_key:string;created_at:string}>;}
export function latestMatchingVersion(id:string,snapshotJson:string){
  migrate();
  return sqlite.prepare("SELECT version FROM document_versions WHERE document_id=? AND snapshot_json=? AND status='READY' ORDER BY version DESC LIMIT 1").get(id,snapshotJson) as {version:number}|undefined;
}
export async function readVersionFile(id:string,version:number,format:"xlsx"|"pdf"){migrate();const row=sqlite.prepare("SELECT excel_key,pdf_key FROM document_versions WHERE document_id=? AND version=? AND status='READY'").get(id,version) as {excel_key:string;pdf_key:string}|undefined;if(!row)throw new Error("Version not found");return storage.read(format==="xlsx"?row.excel_key:row.pdf_key);}
export async function readVersionPreview(id:string,version:number){
  migrate();
  const row=sqlite.prepare("SELECT pdf_key FROM document_versions WHERE document_id=? AND version=? AND status='READY'").get(id,version) as {pdf_key:string}|undefined;
  if(!row)throw new Error("Version not found");
  const previewKey=previewKeyFromPdfKey(row.pdf_key);
  try{
    return await storage.read(previewKey);
  }catch(error){
    if(!(error&&typeof error==="object"&&"code" in error&&error.code==="ENOENT"))throw error;
  }
  const pdf=await storage.read(row.pdf_key);
  const preview=await renderPdfFirstPagePreview(pdf);
  await storage.put(previewKey,preview);
  return preview;
}
