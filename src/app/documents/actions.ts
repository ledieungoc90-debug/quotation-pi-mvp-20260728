"use server";
import { redirect } from "next/navigation";
import { upsertCustomer } from "@/modules/customers/service";
import { copyDocument, saveDraft } from "@/modules/documents/service";
import { parseDraftPayload } from "@/modules/documents/payload-schema";
import { DEFAULT_TENANT_ID } from "@/modules/product-sources/bootstrap";
import { listProductSources } from "@/modules/product-sources/repository";
import { setLastUsedCompany } from "@/modules/settings/company-service";
import { getSaveErrorMessage } from "@/modules/documents/save-error-message";

export async function saveDraftAction(form:FormData){
  try{
    const id=String(form.get("documentId")??"")||undefined;
    const payload=parseDraftPayload(JSON.parse(String(form.get("payload"))),{
      isNew:!id,
      allowedSourceIds:new Set(listProductSources(DEFAULT_TENANT_ID).map(source=>source.id)),
    });
    upsertCustomer(payload.buyer);
    const baseUpdatedAt=String(form.get("baseUpdatedAt")??"")||undefined;
    const saved=saveDraft(payload,id,baseUpdatedAt);
    if(payload.sourceCompanyId)setLastUsedCompany(payload.sourceCompanyId);
    return {ok:true as const,id:saved.id};
  }catch(error){
    return {ok:false as const,error:getSaveErrorMessage(error)};
  }
}
export async function copyDocumentAction(form:FormData){const saved=copyDocument(String(form.get("id")));redirect(`/documents/${saved.id}/edit`);}
