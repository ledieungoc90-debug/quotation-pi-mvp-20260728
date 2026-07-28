import Link from "next/link";
import { listFeishuWorkOrders } from "@/modules/orders/service";

export const dynamic = "force-dynamic";

export default async function FeishuOrdersPage() {
  const workOrders = await listFeishuWorkOrders();
  return (
    <main>
      <header>
        <Link href="/">← 首页</Link>
        <h1>飞书订单工作台</h1>
      </header>
      <p>实时读取“采购跟进”和关联“产品明细”。</p>
      <div className="panel table-scroll">
        <table>
          <thead>
            <tr>
              <th>PI编号</th>
              <th>产品</th>
              <th>当前阶段</th>
              <th>询价状态</th>
              <th>下一步动作</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {workOrders.map((order) => (
              <tr key={order.id}>
                <td>{order.piNumber || "待生成"}</td>
                <td>{order.lines.map((line) => line.productCode).join("、") || "未关联产品"}</td>
                <td>{order.stage || "-"}</td>
                <td>{order.quotationStatus || "-"}</td>
                <td>{order.nextAction || "-"}</td>
                <td>
                  <Link href={`/documents/new?feishuProcurementId=${encodeURIComponent(order.id)}`}>
                    制作 PI
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
