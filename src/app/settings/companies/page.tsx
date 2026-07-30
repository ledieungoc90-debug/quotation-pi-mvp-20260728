import Link from "next/link";
import { WorkspaceRouteShell } from "@/components/workspace/workspace-route-shell";
import { listCompanyProfiles } from "@/modules/settings/company-service";
import {
  companyActiveAction,
  companyDefaultAction,
  companyProfileAction,
} from "./actions";

export const dynamic = "force-dynamic";

function Field({
  name,
  label,
  required = false,
}: {
  name: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input name={name} required={required} />
    </label>
  );
}

export default function Companies() {
  const companies = listCompanyProfiles(true);

  return (
    <WorkspaceRouteShell
      eyebrow="系统资料维护"
      title="公司设置"
      status={`${companies.length} 个主体`}
    >
      <section className="workspace-route-page wide">
        <p className="warning">
          银行账户和付款条款只能在对应公司下维护，避免制单时误选。
        </p>
        <section className="panel">
          <div className="section-title-row">
            <h2>新增公司</h2>
            <span className="section-count">公司资料预设</span>
          </div>
          <form action={companyProfileAction} className="form-grid">
            <Field name="internalName" label="内部名称" required />
            <Field name="company" label="公司抬头" required />
            <Field name="address" label="公司地址" required />
            <Field name="contact" label="联系人" />
            <Field name="phone" label="联系电话" required />
            <Field name="email" label="公司邮箱" />
            <label>
              公司 Logo
              <input
                type="file"
                name="logo"
                accept="image/png,image/jpeg"
              />
            </label>
            <button className="button-primary">新增公司</button>
          </form>
        </section>
        <section className="panel">
          <div className="section-title-row">
            <h2>已有公司</h2>
            <span className="section-count">{companies.length} 个主体</span>
          </div>
          <ul className="company-list">
            {companies.map((company) => (
              <li className="company-list-item" key={company.id}>
                <div className="company-list-copy">
                  <Link href={`/settings/companies/${company.id}`}>
                    {company.internal_name}
                  </Link>
                  <span>{company.company}</span>
                </div>
                <div className="company-list-status">
                  {company.is_default ? (
                    <span className="status-badge status-success">默认</span>
                  ) : null}
                  <span
                    className={`status-badge ${
                      company.active ? "status-success" : "status-warning"
                    }`}
                  >
                    {company.active ? "启用" : "停用"}
                  </span>
                </div>
                <div className="company-list-actions">
                  {!company.is_default && company.active ? (
                    <form className="inline" action={companyDefaultAction}>
                      <input type="hidden" name="id" value={company.id} />
                      <button className="small button-secondary">
                        设为默认
                      </button>
                    </form>
                  ) : null}
                  <form className="inline" action={companyActiveAction}>
                    <input type="hidden" name="id" value={company.id} />
                    <input
                      type="hidden"
                      name="active"
                      value={company.active ? "false" : "true"}
                    />
                    <button className="small button-secondary">
                      {company.active ? "停用" : "启用"}
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </section>
    </WorkspaceRouteShell>
  );
}
