"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createPrivateStorage } from "@/lib/storage";
import { getCompanyProfile, saveCompanyBank, saveCompanyPayment, saveCompanyProfile, setCompanyActive, setCompanyBankActive, setCompanyDefaults, setCompanyPaymentActive, setDefaultCompany } from "@/modules/settings/company-service";

const text=(form:FormData,name:string)=>String(form.get(name)??"").trim();
export async function companyProfileAction(form:FormData){const id=text(form,"id")||undefined;const existing=id?getCompanyProfile(id):undefined;const file=form.get("logo");let logoKey=existing?.logo_key??undefined;if(file instanceof File&&file.size){if(file.size>5*1024*1024)throw new Error("Logo 不能超过 5MB");const ext=file.type==="image/png"?"png":file.type==="image/jpeg"?"jpg":"";if(!ext)throw new Error("Logo 仅支持 PNG 或 JPEG");logoKey=`logos/${randomUUID()}.${ext}`;await createPrivateStorage(resolve(/* turbopackIgnore: true */ process.env.PRIVATE_STORAGE_DIR??"./data/files")).put(logoKey,Buffer.from(await file.arrayBuffer()));}const saved=saveCompanyProfile({internalName:text(form,"internalName"),company:text(form,"company"),address:text(form,"address"),contact:text(form,"contact"),phone:text(form,"phone"),email:text(form,"email"),logoKey},id);redirect(`/settings/companies/${saved}`);}
export async function companyDefaultAction(form:FormData){setDefaultCompany(text(form,"id"));revalidatePath("/settings/companies");}
export async function companyActiveAction(form:FormData){setCompanyActive(text(form,"id"),text(form,"active")==="true");revalidatePath("/settings/companies");}
export async function companyPaymentAction(form:FormData){const companyId=text(form,"companyId");saveCompanyPayment(companyId,{label:text(form,"label"),body:text(form,"body")});revalidatePath(`/settings/companies/${companyId}`);}
export async function companyBankAction(form:FormData){const companyId=text(form,"companyId");saveCompanyBank(companyId,{label:text(form,"label"),accountName:text(form,"accountName"),accountNumber:text(form,"accountNumber"),swift:text(form,"swift"),bankName:text(form,"bankName"),bankAddress:text(form,"bankAddress"),country:text(form,"country"),bankCode:text(form,"bankCode"),branchCode:text(form,"branchCode")});revalidatePath(`/settings/companies/${companyId}`);}
export async function companyDefaultsAction(form:FormData){const companyId=text(form,"companyId");setCompanyDefaults(companyId,{paymentId:text(form,"paymentId")||null,bankId:text(form,"bankId")||null,productSourceId:text(form,"productSourceId")||null});revalidatePath(`/settings/companies/${companyId}`);}
export async function companyPresetActiveAction(form:FormData){const companyId=text(form,"companyId"),id=text(form,"id"),active=text(form,"active")==="true";if(text(form,"kind")==="payment")setCompanyPaymentActive(companyId,id,active);else setCompanyBankActive(companyId,id,active);revalidatePath(`/settings/companies/${companyId}`);}
