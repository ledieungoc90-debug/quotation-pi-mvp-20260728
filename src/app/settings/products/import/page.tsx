import Link from "next/link";import{CatalogImportForm}from"@/components/products/catalog-import-form";
export const dynamic="force-dynamic";export default function ProductImportPage(){return <main className="wide"><header><Link href="/settings/products">← 产品库</Link><h1>导入产品目录</h1></header><p>上传固定 4×2 排版的帽子目录 PDF。系统会提取图片并识别产品代码，确认预览后才写入产品库。</p><CatalogImportForm/></main>}
