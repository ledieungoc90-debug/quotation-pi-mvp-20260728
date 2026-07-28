import Link from "next/link";
import Image from "next/image";
import { listProducts } from "@/modules/products/service";
import { productActiveAction, productDeleteAction } from "../actions";

export const dynamic = "force-dynamic";
export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string,string|undefined>> }) {
  const params = await searchParams;
  const query = params.q ?? "";
  const products = listProducts(query, true) as Array<any>;
  return <main className="wide"><header><Link href="/settings">← 设置</Link><h1>产品库</h1></header>
    {params.imported || params.updated ? <p className="success">导入完成：新增 {params.imported ?? 0}，更新 {params.updated ?? 0}</p> : null}
    <div className="toolbar"><form><input name="q" defaultValue={query} placeholder="搜索产品代码或名称"/><button>搜索</button></form><Link className="button-link" href="/settings/products/import">导入产品目录</Link></div>
    <div className="catalog-grid">{products.map((product) => <article className="catalog-card" key={product.id}>
      {product.image_key ? <Image src={`/product-images?key=${encodeURIComponent(product.image_key)}`} width={180} height={130} alt={product.code}/> : <div className="image-placeholder">暂无图片</div>}
      <b>{product.code}</b><span>{product.name_en}</span><small>{product.category || "未分类"} · {product.active ? "启用" : "停用"}</small>
      <div><Link href={`/settings/products/${product.id}`}>编辑</Link>{" "}<form action={productActiveAction} className="inline"><input type="hidden" name="id" value={product.id}/><input type="hidden" name="active" value={product.active ? "false" : "true"}/><button className="small">{product.active ? "停用" : "启用"}</button></form>{" "}<form action={productDeleteAction} className="inline"><input type="hidden" name="id" value={product.id}/><button className="small danger">删除</button></form></div>
    </article>)}</div>
  </main>;
}
