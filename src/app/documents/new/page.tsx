import Link from "next/link";
import { DocumentEditor } from "@/components/document/document-editor";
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

  return (
    <main className="app-page">
      <header>
        <Link href="/">← 首页</Link>
        <h1>
          {workOrder
            ? `制作 PI · ${workOrder.piNumber || "待生成"}`
            : "新建单据"}
        </h1>
      </header>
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
    </main>
  );
}
