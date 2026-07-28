"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { selectWorkspaceCompany } from "@/app/actions";

type CompanyOption = { id: string; label: string };

export function CompanySwitcher({ companies, currentCompanyId }: { companies: CompanyOption[]; currentCompanyId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="company-switcher">
      <span>当前公司</span>
      <select
        aria-label="当前公司"
        value={currentCompanyId}
        disabled={pending}
        onChange={(event) => {
          const companyId = event.target.value;
          startTransition(async () => {
            await selectWorkspaceCompany(companyId);
            router.refresh();
          });
        }}
      >
        {companies.map((company) => <option value={company.id} key={company.id}>{company.label}</option>)}
      </select>
    </label>
  );
}
