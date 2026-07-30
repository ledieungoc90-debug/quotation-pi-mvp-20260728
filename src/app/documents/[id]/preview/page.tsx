import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitPiButton } from "@/components/document/submit-pi-button";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { formatMoney } from "@/lib/money";
import { getDocument } from "@/modules/documents/service";

export const dynamic = "force-dynamic";

export default async function DraftPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const document = getDocument(id);
  if (!document || document.snapshot.type !== "PI") notFound();

  return (
    <WorkspaceRouteShell
      eyebrow="正式提交前确认"
      title="PI 预览"
      status="草稿预览"
    >
    <section className="workspace-route-page draft-preview-page">
      <div className="draft-preview-header">
        <div>
          <p className="document-status status-badge status-warning">草稿预览，不占用正式 PI 编号</p>
          <h1>PI 预览</h1>
          <p>
            客户：{document.snapshot.buyer.company} · 总金额：
            {document.snapshot.currency}{" "}
            {formatMoney(document.snapshot.totals.totalMinor)}
          </p>
        </div>
        <div className="document-detail-actions">
          <Link className="button-link button-secondary" href={`/documents/${id}/edit`}>
            返回修改
          </Link>
          <a
            className="button-link button-secondary"
            href={`/documents/${id}/preview/pdf`}
            target="_blank"
            rel="noreferrer"
          >
            打开完整 PDF
          </a>
          <SubmitPiButton id={id} />
        </div>
      </div>
      <a
        className="document-preview-image-link"
        href={`/documents/${id}/preview/pdf`}
        target="_blank"
        rel="noreferrer"
        aria-label="查看完整 PI 草稿 PDF"
      >
        <Image
          className="document-preview-image"
          title="PI 草稿预览"
          alt="PI 草稿 PDF 第一页"
          src={`/documents/${id}/preview/image`}
          width={893}
          height={1263}
          priority
          unoptimized
        />
      </a>
    </section>
    </WorkspaceRouteShell>
  );
}
