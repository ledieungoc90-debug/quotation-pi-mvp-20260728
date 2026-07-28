import Link from "next/link";
import { DocumentEditor } from "@/components/document/document-editor";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { searchCustomers } from "@/modules/customers/service";
import { loadProductSourceContext } from "@/modules/product-sources/context";
import { getCompanyPresetBundle } from "@/modules/settings/company-service";
import { getSettings } from "@/modules/settings/service";
import { loadWorkspaceCompanies } from "@/modules/settings/workspace-companies";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { companyIds, currentCompanyId } = loadWorkspaceCompanies();
  const companyBundles = companyIds.map(getCompanyPresetBundle);
  const productContext = await loadProductSourceContext(currentCompanyId);

  return (
    <WorkspaceShell
      companyBundles={companyBundles}
      currentCompanyId={currentCompanyId}
    >
      <p>
        <Link href="/orders">打开飞书订单工作台 →</Link>
      </p>
      <DocumentEditor
        key={currentCompanyId}
        products={productContext.products as any}
        productSources={productContext.sources}
        initialProductSourceId={productContext.selectedSourceId}
        companyProductSourceDefaults={productContext.companyDefaults}
        settings={getSettings() as any}
        companyBundles={companyBundles}
        preferredCompanyId={currentCompanyId}
        customers={searchCustomers("") as any}
      />
    </WorkspaceShell>
  );
}
