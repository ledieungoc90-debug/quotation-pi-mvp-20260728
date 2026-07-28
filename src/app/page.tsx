import { DocumentEditor } from "@/components/document/document-editor";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { searchCustomers } from "@/modules/customers/service";
import { listDocumentProducts } from "@/modules/products/connected-service";
import { getCompanyPresetBundle } from "@/modules/settings/company-service";
import { getSettings } from "@/modules/settings/service";
import { loadWorkspaceCompanies } from "@/modules/settings/workspace-companies";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { companyIds, currentCompanyId } = loadWorkspaceCompanies();
  const companyBundles = companyIds.map(getCompanyPresetBundle);
  const { products } = await listDocumentProducts();

  return (
    <WorkspaceShell companyBundles={companyBundles} currentCompanyId={currentCompanyId}>
      <p><Link href="/orders">打开飞书订单工作台 →</Link></p>
      <DocumentEditor
        key={currentCompanyId}
        products={products as any}
        settings={getSettings() as any}
        companyBundles={companyBundles}
        preferredCompanyId={currentCompanyId}
        customers={searchCustomers("") as any}
      />
    </WorkspaceShell>
  );
}
