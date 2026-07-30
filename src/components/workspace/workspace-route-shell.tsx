import type { ReactNode } from "react";
import { getCompanyPresetBundle } from "@/modules/settings/company-service";
import { loadWorkspaceCompanies } from "@/modules/settings/workspace-companies";
import { WorkspaceShell } from "./workspace-shell";

export function WorkspaceRouteShell({
  children,
  title,
  eyebrow,
  status,
  mainClassName = "workspace-route",
}: {
  children: ReactNode;
  title: string;
  eyebrow: string;
  status: string;
  mainClassName?: string;
}) {
  const { companyIds, currentCompanyId } = loadWorkspaceCompanies();

  return (
    <WorkspaceShell
      companyBundles={companyIds.map(getCompanyPresetBundle)}
      currentCompanyId={currentCompanyId}
      eyebrow={eyebrow}
      title={title}
      status={status}
      mainClassName={mainClassName}
    >
      {children}
    </WorkspaceShell>
  );
}
