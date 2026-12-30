import type { Metadata } from "next";
import { reportAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Scanner } from "@/components/scanner";
import { requireUser } from "@/lib/session";
import { CATEGORIES, CATEGORY_INFO, SEVERITIES } from "@/lib/types";

export const metadata: Metadata = { title: "Scan & share" };

export default async function Scan() {
  const user = await requireUser("analyst");
  return (
    <>
      <div className="page-head">
        <h1>Scan a log and share what you find</h1>
        <p className="muted">The scanner looks for SQL injection, cross-site scripting, path traversal, login brute force and scanning tools.</p>
      </div>
      <Scanner orgName={user.org_name ?? ""} />
      <section className="card">
        <h2>Report something else</h2>
        <p className="muted">Use this for a phishing website or a harmful file.</p>
        <ActionForm action={reportAction}>
          <div className="two" style={{ marginBottom: 0, gap: "0 1.25rem" }}>
            <label className="field">Type
              <select name="type" defaultValue="domain">
                <option value="domain">Website domain</option><option value="ip">IP address</option><option value="sha256">File hash (SHA-256)</option>
              </select>
            </label>
            <label className="field">Address, domain or hash<input name="value" required maxLength={300} placeholder="fake-login.example" className="mono" /></label>
            <label className="field">Attack type
              <select name="category" defaultValue="phishing">{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_INFO[c].label}</option>)}</select>
            </label>
            <label className="field">Severity
              <select name="severity" defaultValue="high">{SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
            </label>
          </div>
          <label className="field">What happened?<textarea name="evidence" rows={3} required minLength={3} maxLength={2000} placeholder="Customers received an SMS with this link" /></label>
          <button className="button primary">Share anonymously</button>
        </ActionForm>
      </section>
    </>
  );
}
