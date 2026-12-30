import type { Metadata } from "next";
import Link from "next/link";
import { ThreatList } from "@/components/threat-list";
import { getDb } from "@/lib/db";
import { listThreats } from "@/lib/service";
import { requireUser } from "@/lib/session";
import type { Status } from "@/lib/types";

export const metadata: Metadata = { title: "Threats" };

const TABS: { status?: Status; label: string }[] = [
  { label: "All" },
  { status: "pending", label: "Waiting for review" },
  { status: "verified", label: "Verified" },
  { status: "rejected", label: "Rejected" },
  { status: "expired", label: "Expired" },
];

export default async function Threats({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const params = await searchParams;
  const status = TABS.find((t) => t.status && t.status === params.status)?.status;
  const search = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const threats = await listThreats(await getDb(), { status, search });
  return (
    <>
      <h1>Threats</h1>
      <nav className="tabs" aria-label="Filter by status">
        {TABS.map((t) => {
          const query = new URLSearchParams({ ...(t.status && { status: t.status }), ...(search && { q: search }) });
          return <Link key={t.label} href={`/threats?${query}`} aria-current={t.status === status ? "page" : undefined}>{t.label}</Link>;
        })}
      </nav>
      <section className="card">
        <form className="row" role="search">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" type="search" defaultValue={search} aria-label="Search by address, domain or hash" placeholder="Search by address, domain or hash" style={{ flex: "1 1 14rem", width: "auto" }} />
          <button className="button">Search</button>
        </form>
        <ThreatList threats={threats} empty="No threats match this filter." />
      </section>
    </>
  );
}
