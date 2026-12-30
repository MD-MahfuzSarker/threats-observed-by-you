import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { reviewAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AdviceBlock } from "@/components/advice-block";
import { CategoryName, SeverityTag, StatusTag } from "@/components/ui";
import { getDb } from "@/lib/db";
import { scoreParts } from "@/lib/score";
import { BLOCK_DAYS, getThreat } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { CATEGORY_INFO } from "@/lib/types";

export const metadata: Metadata = { title: "Threat" };

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

export default async function ThreatPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const found = /^\d{1,9}$/.test(id) ? await getThreat(await getDb(), user, Number(id)) : null;
  if (!found) notFound();
  const { threat, reports } = found;
  return (
    <>
      <div className="page-head">
        <h1 className="mono" style={{ overflowWrap: "anywhere" }}>{threat.value}</h1>
        <div className="row">
          <SeverityTag value={threat.severity} /><StatusTag value={threat.status} />
          <span><CategoryName value={threat.category} /> <span className="muted">(MITRE {CATEGORY_INFO[threat.category].mitre})</span></span>
        </div>
        <p className="muted" style={{ marginTop: ".5rem" }}>
          First seen {date.format(threat.first_seen)}, last seen {date.format(threat.last_seen)}.
          {threat.status === "verified" && threat.expires_at && ` Blocked until ${date.format(threat.expires_at)}.`}
        </p>
        {threat.note && <p>Verifier&apos;s note: {threat.note}</p>}
      </div>

      <div className="two">
        {user.role === "verifier" && (
          <section className="card warning">
            <h2>Your decision</h2>
            <ActionForm action={reviewAction}>
              <input type="hidden" name="id" value={threat.id} />
              <label className="field">Block for
                <select name="days" defaultValue="14">{BLOCK_DAYS.map((d) => <option key={d} value={d}>{d} days</option>)}</select>
              </label>
              <label className="field">Note (needed to reject)<input name="note" maxLength={300} /></label>
              <div className="row">
                <button className="button primary" name="decision" value="verified">Approve for blocklist</button>
                <button className="button danger" name="decision" value="rejected">Reject</button>
              </div>
            </ActionForm>
          </section>
        )}
        <section className="card">
          <h2>Confidence</h2>
          <p className="score">{threat.confidence}<span className="muted" style={{ fontSize: "1rem" }}>/100</span></p>
          <table><tbody>
            {scoreParts({ ...threat, verified: threat.status === "verified" }).map((p) => <tr key={p.label}><td>{p.label}</td><td>+{p.points}</td></tr>)}
          </tbody></table>
        </section>
        <section className="card">
          <h2>Who reported it</h2>
          <ul className="plain">
            {reports.map((r) => (
              <li key={r.id}>
                <b>{r.alias}</b>{r.mine && " (your organization)"} <span className="muted">· {r.day}</span>
                <code className="evidence">{r.evidence}</code>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="card"><h2>What to do</h2><AdviceBlock category={threat.category} /></section>
    </>
  );
}
