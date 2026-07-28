import type { ReactNode } from "react";
import { CompanySwitcher } from "./company-switcher";
import { WorkspaceNav } from "./workspace-nav";

type CompanyBundle = { company: { id: string; internal_name: string } };

export function WorkspaceShell({ children, companyBundles, currentCompanyId }: { children: ReactNode; companyBundles: CompanyBundle[]; currentCompanyId: string }) {
  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-brand">维万AI超级助手</div>
        <WorkspaceNav />
        <CompanySwitcher companies={companyBundles.map(({ company }) => ({ id: company.id, label: company.internal_name }))} currentCompanyId={currentCompanyId} />
      </aside>
      <div className="workspace-content">
        <header className="workspace-header"><div><p>快速制单工作区</p><h1>创建新的 PI</h1></div><div className="workspace-header-actions"><div className="mobile-company-switcher"><CompanySwitcher companies={companyBundles.map(({ company }) => ({ id: company.id, label: company.internal_name }))} currentCompanyId={currentCompanyId} /></div><span className="draft-status">草稿</span></div></header>
        <main className="workspace-main">{children}</main>
      </div>
    </div>
  );
}
