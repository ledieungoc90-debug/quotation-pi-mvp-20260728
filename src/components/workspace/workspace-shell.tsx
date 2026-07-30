import type { ReactNode } from "react";
import { CompanySwitcher } from "./company-switcher";
import { WorkspaceNav } from "./workspace-nav";

type CompanyBundle = { company: { id: string; internal_name: string } };

type WorkspaceShellProps = {
  children: ReactNode;
  companyBundles: CompanyBundle[];
  currentCompanyId: string;
  eyebrow?: string;
  title?: string;
  status?: string;
  mainClassName?: string;
};

export function WorkspaceShell({
  children,
  companyBundles,
  currentCompanyId,
  eyebrow = "快速制单工作区",
  title = "创建新的 PI",
  status = "草稿",
  mainClassName = "",
}: WorkspaceShellProps) {
  const companies = companyBundles.map(({ company }) => ({
    id: company.id,
    label: company.internal_name,
  }));

  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="workspace-brand">
          <span className="workspace-brand-mark" aria-hidden="true">
            V
          </span>
          <span>维万AI超级助手</span>
        </div>
        <WorkspaceNav />
        <CompanySwitcher
          companies={companies}
          currentCompanyId={currentCompanyId}
        />
      </aside>
      <div className="workspace-content">
        <header className="workspace-header">
          <div>
            <p>{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <div className="workspace-header-actions">
            <div className="mobile-company-switcher">
              <CompanySwitcher
                companies={companies}
                currentCompanyId={currentCompanyId}
              />
            </div>
            <span className="workspace-status">{status}</span>
          </div>
        </header>
        <main className={`workspace-main ${mainClassName}`.trim()}>
          {children}
        </main>
      </div>
    </div>
  );
}
