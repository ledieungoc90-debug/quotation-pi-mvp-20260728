"use server";
import { redirect } from "next/navigation";
import { resolve } from "node:path";
import sharp from "sharp";
import { createPrivateStorage } from "@/lib/storage";
import { previewCatalog, type CatalogPreviewStatus } from "@/modules/products/catalog/importer";
import { commitCatalogImport } from "@/modules/products/catalog/commit-import";
import { deleteCatalogPreview, getCatalogPreview, storeCatalogPreview } from "@/modules/products/catalog/preview-store";

export type SerializablePreviewItem = { index:number;pageNumber:number;position:number;code:string|null;proposedName:string|null;category:string;status:CatalogPreviewStatus;error?:string;thumbnail:string };
export type PreviewActionState = { error?:string;token?:string;sourceName?:string;items?:SerializablePreviewItem[] };
export async function previewCatalogAction(_:PreviewActionState,formData:FormData):Promise<PreviewActionState>{
 const file=formData.get("catalog"); if(!(file instanceof File)||!file.size)return{error:"请选择产品目录 PDF"};if(file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf"))return{error:"只支持 PDF 文件"};if(file.size>25*1024*1024)return{error:"PDF 不能超过 25MB"};
 try{const preview=await previewCatalog(Buffer.from(await file.arrayBuffer()),file.name);const token=storeCatalogPreview(preview);const items=await Promise.all(preview.items.map(async(item,index)=>({index,pageNumber:item.pageNumber,position:item.position,code:item.code,proposedName:item.proposedName,category:item.category,status:item.status,...(item.error?{error:item.error}:{}),thumbnail:`data:image/jpeg;base64,${(await sharp(item.image).resize({width:180,height:130,fit:"contain",background:{r:255,g:255,b:255,alpha:1}}).jpeg({quality:72}).toBuffer()).toString("base64")}`})));return{token,sourceName:file.name,items};}catch(error){return{error:error instanceof Error?error.message:"产品目录识别失败"};}
}
export async function commitCatalogAction(formData:FormData){const token=String(formData.get("token")??"");const selected=formData.getAll("selected").map(Number).filter(Number.isInteger);if(!selected.length)throw new Error("请至少选择一个有效产品");const preview=getCatalogPreview(token);const storage=createPrivateStorage(resolve(/* turbopackIgnore: true */process.env.PRIVATE_STORAGE_DIR??"./data/files"));const result=await commitCatalogImport(preview,selected,storage);deleteCatalogPreview(token);redirect(`/settings/products?imported=${result.created}&updated=${result.updated}`);}
