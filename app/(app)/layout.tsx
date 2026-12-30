import type { ReactNode } from "react";
import { signOutAction } from "@/app/actions";
import { NavLinks } from "@/components/nav-links";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/types";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const links = [
    { href: "/dashboard", label: "Dashboard" },
    ...(user.role === "analyst" ? [{ href: "/scan", label: "Scan & share" }] : []),
    { href: "/threats", label: "Threats" },
    { href: "/rules", label: "Firewall rules" },
    { href: "/advice", label: "Advice" },
    ...(user.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
    { href: "/docs", label: "Docs" },
  ];
  return (
    <>
      <SiteHeader home="/dashboard">
        <NavLinks links={links} />
        <div className="who">
          <span>{user.org_name ?? user.name} <span className="muted">({ROLE_LABEL[user.role]})</span></span>
          <form action={signOutAction}><button className="button small">Sign out</button></form>
        </div>
      </SiteHeader>
      <p className="demo-note"><b>Simulated data:</b> the demo organizations, addresses and threats here are made up.</p>
      <main>{children}</main>
    </>
  );
}
