import Link from "next/link";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { listFeishuWorkOrders } from "@/modules/orders/service";

export const dynamic = "force-dynamic";

export default async function FeishuOrdersPage() {
  let workOrders: Awaited<ReturnType<typeof listFeishuWorkOrders>> = [];
  let loadError = "";
  try {
    workOrders = await listFeishuWorkOrders();
  } catch {
    loadError = "飞书订单暂时无法读取，请检查应用配置或稍后重试。";
  }

  return (
    <WorkspaceRouteShell
      eyebrow="飞书实时数据"
      title="采购跟进"
      status={`${workOrders.length} 个订单`}
    >
      <section className="workspace-route-page">
        <div className="route-toolbar">
          <div className="route-toolbar-copy">
            <p className="route-kicker">供应链协作</p>
            <p className="route-summary">
              实时读取采购跟进和关联产品明细，并从订单继续制作 PI。
            </p>
          </div>
          <Link className="button-link button-secondary" href="/">
            返回制单工作台
          </Link>
        </div>
        {loadError ? (
          <p className="route-error" role="alert">
            {loadError}
          </p>
        ) : null}
        <div className="panel table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>PI 编号</th>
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
                  <td className="numeric-cell">{order.piNumber || "待生成"}</td>
                  <td>
                    {order.lines.map((line) => line.productCode).join("、") ||
                      "未关联产品"}
                  </td>
                  <td>{order.stage || "-"}</td>
                  <td>
                    <span className="status-badge status-warning">
                      {order.quotationStatus || "-"}
                    </span>
                  </td>
                  <td>{order.nextAction || "-"}</td>
                  <td>
                    <Link
                      className="table-action-link"
                      href={`/documents/new?feishuProcurementId=${encodeURIComponent(order.id)}`}
                    >
                      制作 PI
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {workOrders.length === 0 ? (
            <p className="route-empty">暂无需要跟进的采购订单。</p>
          ) : null}
        </div>
      </section>
    </WorkspaceRouteShell>
  );
}
