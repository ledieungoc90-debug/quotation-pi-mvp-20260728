import Link from "next/link";
import { DocumentEditor } from "@/components/document/document-editor";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { searchCustomers } from "@/modules/customers/service";
import {
  getFeishuWorkOrder,
  workOrderToDocumentInitial,
} from "@/modules/orders/service";
import { loadProductSourceContext } from "@/modules/product-sources/context";
import {
  getCompanyPresetBundle,
  getPreferredCompany,
  listCompanyProfiles,
} from "@/modules/settings/company-service";
import { getSettings } from "@/modules/settings/service";

export const dynamic = "force-dynamic";

export default async function NewDocument({
  searchParams,
}: {
  searchParams: Promise<{ feishuProcurementId?: string }>;
}) {
  const query = await searchParams;
  const companies = listCompanyProfiles(false);
  const preferred = getPreferredCompany();
  const workOrder = query.feishuProcurementId
    ? await getFeishuWorkOrder(query.feishuProcurementId)
    : undefined;
  const initial = workOrderToDocumentInitial(workOrder);
  const companyId = preferred?.id;
  const productContext = await loadProductSourceContext(companyId);
  const title = workOrder
    ? `制作 PI · ${workOrder.piNumber || "待生成"}`
    : "新建单据";

  return (
    <WorkspaceRouteShell
      eyebrow={workOrder ? "来自采购跟进" : "报价与 PI"}
      title={title}
      status="编辑中"
    >
    <section className="workspace-route-page app-page">
      <Link className="route-back-link" href="/">← 返回首页工作台</Link>
      <DocumentEditor
        initial={initial}
        products={productContext.products as any}
        productSources={productContext.sources}
        initialProductSourceId={productContext.selectedSourceId}
        companyProductSourceDefaults={productContext.companyDefaults}
        settings={getSettings() as any}
        companyBundles={companies.map((company) =>
          getCompanyPresetBundle(company.id),
        )}
        preferredCompanyId={preferred?.id}
        customers={searchCustomers("") as any}
      />
    </section>
    </WorkspaceRouteShell>
  );
}
