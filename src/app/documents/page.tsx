import Link from "next/link";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { formatMoney } from "@/lib/money";
import { listDocuments } from "@/modules/documents/service";

export const dynamic = "force-dynamic";

export default async function Documents({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = (await searchParams).q ?? "";
  const rows = listDocuments(q) as any[];

  return (
    <WorkspaceRouteShell
      eyebrow="报价与 PI 历史"
      title="单据管理"
      status={`${rows.length} 份单据`}
    >
      <section className="workspace-route-page">
        <div className="route-toolbar">
          <div className="route-toolbar-copy">
            <p className="route-kicker">报价与 PI 历史</p>
            <p className="route-summary">按编号或客户名称查找历史单据。</p>
          </div>
          <Link
            className="button-link button-primary"
            href="/documents/new"
          >
            新建单据
          </Link>
        </div>
        <form className="route-search">
          <label>
            搜索单据
            <input
              name="q"
              defaultValue={q}
              placeholder="编号或客户名称"
            />
          </label>
          <button className="button-secondary">搜索</button>
        </form>
        <div className="panel table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>编号</th>
                <th>类型</th>
                <th>客户</th>
                <th>金额</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link href={`/documents/${row.id}`}>{row.number}</Link>
                  </td>
                  <td>{row.type}</td>
                  <td>{row.buyer_company}</td>
                  <td className="numeric-cell">
                    {row.currency} {formatMoney(row.total_minor)}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${
                        row.status === "EXPORTED"
                          ? "status-success"
                          : "status-warning"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </WorkspaceRouteShell>
  );
}
