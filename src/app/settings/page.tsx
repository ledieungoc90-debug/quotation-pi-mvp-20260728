import Link from "next/link";
import Image from "next/image";
import { getSettings } from "@/modules/settings/service";
import { listProducts } from "@/modules/products/service";
import { formatMoney } from "@/lib/money";
import { defaultsAction, productAction, productActiveAction } from "./actions";

export const dynamic="force-dynamic";
const Field=({name,label,required=false}:{name:string;label:string;required?:boolean})=><label>{label}<input name={name} required={required}/></label>;
export default function Settings(){const settings=getSettings() as any;const products=listProducts("",true) as any[];return <main className="wide"><header><Link href="/">← 首页</Link><h1>简易设置</h1></header><p className="warning">MVP 无账号权限，仅限受控内网使用</p><div className="settings-grid">
  <section className="panel"><h2>产品目录</h2><p>管理产品图片、代码、英文名称和目录导入。</p><Link className="button-link" href="/settings/products">进入产品库 →</Link></section>
  <section className="panel"><h2>公司主体、银行与付款预设</h2><p>维护多套公司抬头，并在每家公司下绑定专属银行账户和付款条款。</p><Link className="button-link" href="/settings/companies">进入公司主体预设 →</Link></section>
  <section className="panel"><h2>新增产品</h2><form action={productAction} className="form-grid"><Field name="code" label="产品编码" required/><Field name="nameEn" label="英文名称" required/><Field name="nameZh" label="中文名称"/><Field name="description" label="规格描述"/><Field name="unit" label="单位" required/><Field name="referencePrice" label="默认参考价"/><Field name="referenceCurrency" label="参考币种"/><label>产品图片<input type="file" name="image" accept="image/png,image/jpeg"/></label><button>添加产品</button></form><ul>{products.map((product)=><li key={product.id}>{product.image_key&&<Image className="thumb" width={36} height={36} src={`/product-images?key=${encodeURIComponent(product.image_key)}`} alt=""/>}{product.code} · {product.name_en}{product.reference_price_minor!=null?` · ${product.reference_currency||"USD"} ${formatMoney(product.reference_price_minor)}`:""} · <Link href={`/settings/products/${product.id}`}>编辑</Link> <form action={productActiveAction} className="inline"><input type="hidden" name="id" value={product.id}/><input type="hidden" name="active" value={product.active?"false":"true"}/><button className="small">{product.active?"停用":"启用"}</button></form></li>)}</ul></section>
  <section className="panel"><h2>默认条款</h2><form action={defaultsAction} className="form-grid"><label>默认币种<input name="currency" defaultValue={settings.defaults.currency} required/></label><label>默认贸易条款<input name="tradeTerm" defaultValue={settings.defaults.tradeTerm} required/></label><label>默认有效天数<input name="validDays" type="number" min="0" defaultValue={settings.defaults.validDays} required/></label><label>默认交付周期<input name="delivery" defaultValue={settings.defaults.delivery}/></label><label>默认备注<textarea name="notes" defaultValue={settings.defaults.notes}/></label><button>保存默认条款</button></form></section>
</div></main>}
