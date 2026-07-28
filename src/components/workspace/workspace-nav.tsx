"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type IconName = "home" | "documents" | "products" | "customers" | "company" | "permissions";
type WorkspaceNavItem = { label: string; icon: IconName; href?: string; disabled?: boolean };

export const workspaceNavItems: readonly WorkspaceNavItem[] = [
  { label: "首页工作台", href: "/", icon: "home" },
  { label: "单据管理", href: "/documents", icon: "documents" },
  { label: "产品目录", href: "/settings/products", icon: "products" },
  { label: "客户资料", href: "/#customer", icon: "customers" },
  { label: "公司设置", href: "/settings/companies", icon: "company" },
  { label: "账号与权限", icon: "permissions", href: undefined, disabled: true },
] as const;

const paths: Record<IconName, React.ReactNode> = {
  home: <><rect x="3" y="3" width="6" height="6"/><rect x="15" y="3" width="6" height="6"/><rect x="3" y="15" width="6" height="6"/><rect x="15" y="15" width="6" height="6"/></>,
  documents: <><path d="M6 2h9l4 4v16H6z"/><path d="M14 2v5h5M9 12h7M9 16h7"/></>,
  products: <><path d="m4 7 8-4 8 4-8 4z"/><path d="M4 7v10l8 4 8-4V7M12 11v10"/></>,
  customers: <><circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 2-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M17 14c2.7.4 4 2.4 4 5"/></>,
  company: <><path d="M4 22V5l8-3v20M12 8h8v14M2 22h20"/><path d="M7 7h2M7 11h2M7 15h2M15 12h2M15 16h2"/></>,
  permissions: <><path d="M12 2 4 5v6c0 5.2 3.4 9.1 8 11 4.6-1.9 8-5.8 8-11V5z"/><path d="M9 12l2 2 4-5"/></>,
};

export function WorkspaceIcon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export function WorkspaceNav() {
  const pathname = usePathname();
  return (
    <nav className="workspace-nav" aria-label="工作区导航">
      {workspaceNavItems.map((item) => {
        const active = item.href === "/" ? pathname === "/" : item.href?.includes("#") ? false : Boolean(item.href && pathname.startsWith(item.href));
        const content = <><WorkspaceIcon name={item.icon}/>{item.label}</>;
        if (item.disabled) return <span className="workspace-nav-item is-disabled" aria-disabled="true" key={item.label}>{content}</span>;
        return <Link className={`workspace-nav-item${active ? " is-active" : ""}`} href={item.href!} aria-current={active ? "page" : undefined} key={item.label}>{content}</Link>;
      })}
    </nav>
  );
}
