import { formatMoney } from "@/lib/money";

export type ProductOption = { id:string;code:string;name_en:string;description?:string;unit:string;image_key?:string;reference_price_minor?:number|null;reference_currency?:string;sourceId?:string;sourceRecordId?:string;sourceName?:string };
export type EditableLine = { productId?:string;productCode:string;description:string;quantity:number|string;unit:string;price:string;productImageKey?:string;sourceId?:string;sourceRecordId?:string;sourceName?:string };

export function createLineFromProduct(product:ProductOption):EditableLine{return{productId:product.id,productCode:product.code,description:[product.name_en,product.description].filter(Boolean).join(" · "),quantity:1,unit:product.unit,price:product.reference_price_minor==null?"":formatMoney(product.reference_price_minor),productImageKey:product.image_key,sourceId:product.sourceId,sourceRecordId:product.sourceRecordId,sourceName:product.sourceName};}
export function applyProductToLine(line:EditableLine,product:ProductOption):EditableLine{const selected=createLineFromProduct(product);return{...selected,quantity:line.quantity,price:product.reference_price_minor==null?line.price:selected.price};}
export function filterProducts(products:ProductOption[],query:string){const term=query.trim().toLowerCase();if(!term)return products;return products.filter(product=>product.code.toLowerCase().includes(term)||product.name_en.toLowerCase().includes(term));}
