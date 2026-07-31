import { randomUUID } from "node:crypto";
import { migrate, sqlite } from "@/db/client";
import { calculateTotals } from "./calculation";
import { formatDocumentNumber, isInternalDraftNumber } from "./numbering";
import type { DocumentSnapshot, DocumentType } from "./types";

function nextNumber(type: DocumentType, date: string) {
  const prefix = type === "PI" ? "PI" : "QT"; const stem = `${prefix}-${date.replaceAll("-", "")}-`;
  const row = sqlite.prepare("SELECT number FROM documents WHERE number LIKE ? ORDER BY number DESC LIMIT 1").get(`${stem}%`) as {number:string}|undefined;
  return formatDocumentNumber(type, date, row ? Number(row.number.slice(-4)) + 1 : 1);
}
export const DOCUMENT_CONFLICT = "DOCUMENT_CONFLICT";
export function saveDraft(snapshot: Omit<DocumentSnapshot,"number"|"totals"> & {number?:string}, id?: string, baseUpdatedAt?: string) {
  migrate(); const now=new Date().toISOString(); const documentId=id??randomUUID();
  const transaction=sqlite.transaction(()=>{ const existing=id?sqlite.prepare("SELECT number,created_at,updated_at FROM documents WHERE id=?").get(id) as {number:string;created_at:string;updated_at:string}|undefined:undefined; if(existing&&baseUpdatedAt&&existing.updated_at!==baseUpdatedAt)throw new Error(DOCUMENT_CONFLICT); const requestedNumber=snapshot.number?.trim(); const number=existing?.number??(requestedNumber||undefined)??(snapshot.type==="PI"?`DRAFT-${documentId}`:nextNumber(snapshot.type,snapshot.date)); const totals=calculateTotals(snapshot); const complete:DocumentSnapshot={...snapshot,number,totals}; sqlite.prepare(`INSERT INTO documents (id,number,type,status,buyer_company,currency,total_minor,snapshot_json,created_at,updated_at) VALUES (@id,@number,@type,'DRAFT',@buyer,@currency,@total,@json,@created,@now) ON CONFLICT(id) DO UPDATE SET type=@type,status='DRAFT',buyer_company=@buyer,currency=@currency,total_minor=@total,snapshot_json=@json,updated_at=@now`).run({id:documentId,number,type:snapshot.type,buyer:snapshot.buyer.company,currency:snapshot.currency,total:totals.totalMinor,json:JSON.stringify(complete),created:existing?.created_at??now,now}); return {id:documentId,number,snapshot:complete}; }); return transaction();
}
export function getDocument(id:string){ migrate(); const row=sqlite.prepare("SELECT * FROM documents WHERE id=?").get(id) as any; return row?{...row,snapshot:JSON.parse(row.snapshot_json) as DocumentSnapshot}:null; }
export function promoteDocumentNumber(id:string){
  migrate();
  return sqlite.transaction(()=>{
    const row=sqlite.prepare("SELECT number,type,snapshot_json FROM documents WHERE id=?").get(id) as {number:string;type:DocumentType;snapshot_json:string}|undefined;
    if(!row)throw new Error("Document not found");
    const snapshot=JSON.parse(row.snapshot_json) as DocumentSnapshot;
    if(!isInternalDraftNumber(row.number))return {number:row.number,snapshot,promoted:false};
    const number=nextNumber(row.type,snapshot.date);
    const promotedSnapshot={...snapshot,number};
    sqlite.prepare("UPDATE documents SET number=?,snapshot_json=?,updated_at=? WHERE id=? AND number=?").run(number,JSON.stringify(promotedSnapshot),new Date().toISOString(),id,row.number);
    return {number,snapshot:promotedSnapshot,promoted:true};
  })();
}
export function setDocumentFeishuOrder(id:string,recordId:string,lineRecordIds:string[]){
  migrate();
  sqlite.prepare("UPDATE documents SET feishu_order_record_id=?,feishu_order_line_ids=? WHERE id=?").run(recordId,JSON.stringify(lineRecordIds),id);
}
export function getDocumentFeishuOrder(id:string){
  migrate();
  const row=sqlite.prepare("SELECT feishu_order_record_id recordId,feishu_order_line_ids lineIds FROM documents WHERE id=?").get(id) as {recordId:string|null;lineIds:string|null}|undefined;
  return row?.recordId?{recordId:row.recordId,lineRecordIds:row.lineIds?JSON.parse(row.lineIds) as string[]:[]}:undefined;
}
export function setDocumentFeishuSyncState(id:string,state:"SYNCED"|"FAILED",error?:string){
  migrate();
  sqlite.prepare("UPDATE documents SET feishu_sync_state=?,feishu_sync_error=? WHERE id=?").run(state,error??null,id);
}
export function getDocumentFeishuSyncState(id:string){
  migrate();
  const row=sqlite.prepare("SELECT feishu_sync_state state,feishu_sync_error error FROM documents WHERE id=?").get(id) as {state:"SYNCED"|"FAILED"|null;error:string|null}|undefined;
  return {state:row?.state??null,error:row?.error??undefined};
}
export function listDocuments(query=""){ migrate(); return sqlite.prepare("SELECT id,number,type,status,buyer_company,currency,total_minor,updated_at FROM documents WHERE number LIKE ? OR buyer_company LIKE ? ORDER BY updated_at DESC").all(`%${query}%`,`%${query}%`); }
export function copyDocument(id:string){const current=getDocument(id);if(!current)throw new Error("Document not found");const {number:_,totals:__,...input}=current.snapshot;return saveDraft(input);}
