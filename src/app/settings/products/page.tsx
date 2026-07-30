import Image from "next/image";
import Link from "next/link";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { listProducts } from "@/modules/products/service";
import { productActiveAction, productDeleteAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const query = params.q ?? "";
  const products = listProducts(query, true) as Array<any>;

  return (
    <WorkspaceRouteShell
      eyebrow="系统资料维护"
      title="产品目录"
      status={`${products.length} 个产品`}
    >
      <section className="workspace-route-page wide">
        {params.imported || params.updated ? (
          <p className="success">
            导入完成：新增 {params.imported ?? 0}，更新 {params.updated ?? 0}
          </p>
        ) : null}
        <div className="route-toolbar">
          <form className="route-search">
            <label>
              搜索产品目录
              <input
                name="q"
                defaultValue={query}
                placeholder="搜索产品代码或名称"
              />
            </label>
            <button className="button-secondary">搜索</button>
          </form>
          <Link
            className="button-link button-primary"
            href="/settings/products/import"
          >
            导入产品目录
          </Link>
        </div>
        <div className="catalog-grid">
          {products.map((product) => (
            <article className="catalog-card" key={product.id}>
              <div className="catalog-card-image">
                {product.image_key ? (
                  <Image
                    src={`/product-images?key=${encodeURIComponent(product.image_key)}`}
                    width={220}
                    height={150}
                    alt={product.code}
                  />
                ) : (
                  <div className="image-placeholder">暂无图片</div>
                )}
              </div>
              <div className="catalog-card-copy">
                <b>{product.code}</b>
                <span className="catalog-card-name" title={product.name_en}>
                  {product.name_en}
                </span>
                <small>
                  {product.category || "未分类"} ·{" "}
                  <span
                    className={`status-badge ${
                      product.active ? "status-success" : "status-warning"
                    }`}
                  >
                    {product.active ? "启用" : "停用"}
                  </span>
                </small>
              </div>
              <div className="catalog-card-actions">
                <Link href={`/settings/products/${product.id}`}>编辑</Link>
                <form action={productActiveAction} className="inline">
                  <input type="hidden" name="id" value={product.id} />
                  <input
                    type="hidden"
                    name="active"
                    value={product.active ? "false" : "true"}
                  />
                  <button className="small button-secondary">
                    {product.active ? "停用" : "启用"}
                  </button>
                </form>
                <form action={productDeleteAction} className="inline">
                  <input type="hidden" name="id" value={product.id} />
                  <button className="small danger">删除</button>
                </form>
              </div>
            </article>
          ))}
        </div>
        {products.length === 0 ? (
          <p className="route-empty">没有找到匹配的产品。</p>
        ) : null}
      </section>
    </WorkspaceRouteShell>
  );
}
