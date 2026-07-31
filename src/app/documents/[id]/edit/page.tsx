import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentEditor } from "@/components/document/document-editor";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { searchCustomers } from "@/modules/customers/service";
import { getDocument } from "@/modules/documents/service";
import { loadProductSourceContext } from "@/modules/product-sources/context";
import {
  getCompanyPresetBundle,
  getPreferredCompany,
  listCompanyProfiles,
} from "@/modules/settings/company-service";
import { getSettings } from "@/modules/settings/service";

export const dynamic = "force-dynamic";

export default async function Edit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const document = getDocument(id);
  if (!document) notFound();

  const companies = listCompanyProfiles(false);
  const sourceCompanyId = document.snapshot.sourceCompanyId;
  const bundles = companies.map((company) =>
    getCompanyPresetBundle(company.id),
  );
  if (
    sourceCompanyId &&
    !companies.some((company) => company.id === sourceCompanyId)
  ) {
    bundles.unshift(getCompanyPresetBundle(sourceCompanyId));
  }
  const productContext = await loadProductSourceContext(
    sourceCompanyId,
    document.snapshot.productSourceId,
  );

  return (
    <WorkspaceRouteShell
      eyebrow="报价与 PI"
      title={`编辑 ${document.number}`}
      status="编辑中"
    >
    <section className="workspace-route-page app-page">
      <Link className="route-back-link" href={`/documents/${id}`}>← 返回单据</Link>
      <DocumentEditor
        documentId={id}
        baseUpdatedAt={document.updated_at}
        initial={document.snapshot}
        products={productContext.products as any}
        productSources={productContext.sources}
        initialProductSourceId={productContext.selectedSourceId}
        companyProductSourceDefaults={productContext.companyDefaults}
        settings={getSettings() as any}
        companyBundles={bundles}
        preferredCompanyId={sourceCompanyId ?? getPreferredCompany()?.id}
        customers={searchCustomers("") as any}
      />
    </section>
    </WorkspaceRouteShell>
  );
}
