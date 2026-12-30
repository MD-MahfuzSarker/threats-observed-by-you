import type { Metadata } from "next";
import Link from "next/link";
import { ThreatList } from "@/components/threat-list";
import { Bars } from "@/components/ui";
import { getDb } from "@/lib/db";
import { isEarlyWarning } from "@/lib/score";
import { dashboardStats, listThreats } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { CATEGORY_INFO, type Role } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

const NEXT_STEP: Record<Role, { href: string; label: string }> = {
  analyst: { href: "/scan", label: "Scan a log" },
  member: { href: "/rules", label: "Get firewall rules" },
  verifier: { href: "/threats?status=pending", label: "Review waiting threats" },
  admin: { href: "/admin", label: "Manage partners" },
};

export default async function Dashboard() {
  const user = await requireUser();
  const db = await getDb();
  const [stats, verified, pending] = await Promise.all([
    dashboardStats(db),
    listThreats(db, { status: "verified" }),
    listThreats(db, { status: "pending" }),
  ]);
  const warnings = pending.filter((t) => isEarlyWarning(t.partners));
  const next = NEXT_STEP[user.role];
  return (
    <>
      <div className="page-head row" style={{ justifyContent: "space-between" }}>
        <h1>Dashboard</h1>
        <Link className="button primary" href={next.href}>{next.label}</Link>
      </div>
      <dl className="stats">
        <div><dt>In the blocklist</dt><dd>{stats.totals.verified}</dd></div>
        <div><dt>Waiting for review</dt><dd>{stats.totals.pending}</dd></div>
        <div><dt>Reports in 7 days</dt><dd>{stats.totals.reports}</dd></div>
        <div><dt>Active partners</dt><dd>{stats.totals.partners}</dd></div>
      </dl>
      {warnings.length > 0 && (
        <section className="card warning">
          <h2>Early warning</h2>
          <p>Two or more partners reported these. A verifier has not approved them yet, so they are not in the blocklist.</p>
          <ThreatList threats={warnings} empty="" />
        </section>
      )}
      <section className="card">
        <h2>Latest verified threats</h2>
        <ThreatList threats={verified.slice(0, 5)} empty="Nothing has been verified yet." />
      </section>
      <div className="two">
        <Bars title="Reports by sector, last 7 days" rows={stats.sectors} />
        <Bars title="Reports by attack type, last 7 days" rows={stats.categories.map((c) => ({ label: CATEGORY_INFO[c.label].label, value: c.value }))} />
      </div>
    </>
  );
}
