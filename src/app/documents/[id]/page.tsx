import Link from "next/link";
import { notFound } from "next/navigation";
import { ExportButton } from "@/components/document/export-button";
import { DocumentPdfPreview } from "@/components/document/document-pdf-preview";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { formatMoney } from "@/lib/money";
import { listVersions } from "@/modules/documents/export/service";
import { getDocument } from "@/modules/documents/service";
import { copyDocumentAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const document = getDocument(id);
  if (!document) notFound();

  const versions = listVersions(id);
  const previewVersions = versions.map((item) => ({
    version: item.version,
    createdAt: item.created_at,
  }));
  const documentLabel =
    document.snapshot.type === "PI" ? "PI" : "报价单";
  const hasExport = previewVersions.length > 0;
  const hasPendingChanges = hasExport && document.status !== "EXPORTED";
  const statusLabel = hasPendingChanges
    ? "有修改待重新导出"
    : document.status === "EXPORTED"
      ? "已导出"
      : "草稿已保存";

  return (
    <WorkspaceRouteShell
      eyebrow="报价与 PI"
      title={document.snapshot.number}
      status={statusLabel}
    >
    <section className="workspace-route-page document-detail-page">
      <div className="document-detail-header">
        <Link className="route-back-link" href="/documents">← 返回单据管理</Link>
        <div className="document-detail-title-row">
          <div>
            <p className="route-kicker">{documentLabel} 工作区</p>
            <p className={`document-status status-badge ${
              document.status === "EXPORTED" && !hasPendingChanges
                ? "status-success"
                : "status-warning"
            }`}>
              {statusLabel}
            </p>
          </div>
          <div className="document-detail-actions">
            <Link className="button-link button-secondary" href={`/documents/${id}/edit`}>
              编辑 {documentLabel}
            </Link>
            {hasExport ? <ExportButton id={id} /> : null}
            <form action={copyDocumentAction}>
              <input type="hidden" name="id" value={id} />
              <button type="submit">复制为新单据</button>
            </form>
          </div>
        </div>
        <div className="document-detail-summary">
          <span>
            {document.snapshot.type === "PI"
              ? "PROFORMA INVOICE"
              : "QUOTATION"}
          </span>
          <span>客户：{document.snapshot.buyer.company}</span>
          <span>
            总金额：{document.snapshot.currency}{" "}
            {formatMoney(document.snapshot.totals.totalMinor)}
          </span>
        </div>
      </div>

      {hasExport ? (
        <>
          {hasPendingChanges ? (
            <p className="document-export-warning">
              当前预览仍为最近一次导出的 PDF
            </p>
          ) : null}
          <DocumentPdfPreview documentId={id} versions={previewVersions} />
        </>
      ) : (
        <section className="document-preview-empty">
          <h2>这份 {documentLabel} 还没有生成 PDF</h2>
          <p>完成编辑后生成 Excel 和 PDF，最终文件会显示在这里。</p>
          <div className="document-detail-actions">
            <Link className="button-link button-secondary" href={`/documents/${id}/edit`}>
              编辑 {documentLabel}
            </Link>
            <ExportButton id={id} />
          </div>
        </section>
      )}
    </section>
    </WorkspaceRouteShell>
  );
}
