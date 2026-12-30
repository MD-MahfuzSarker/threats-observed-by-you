import type { Metadata } from "next";
import { addAllowlistAction, createOrgAction, orgActiveAction, removeAllowlistAction, resetDemoAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { getDb } from "@/lib/db";
import { auditView, listAllowlist, listOrgs } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { SECTORS } from "@/lib/types";

export const metadata: Metadata = { title: "Admin" };

const time = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

export default async function Admin() {
  const user = await requireUser("admin");
  const db = await getDb();
  const [orgs, allowlist, audit] = await Promise.all([listOrgs(db, user), listAllowlist(db), auditView(db, user)]);
  return (
    <>
      <h1>Admin</h1>
      <section className="card">
        <h2>Partner organizations</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Name</th><th>Sector</th><th>Reports</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
          <tbody>
            {orgs.map((o) => (
              <tr key={o.id}>
                <td>{o.name}</td><td>{o.sector}</td><td>{o.reports}</td>
                <td className={o.active ? "good" : "bad"}>{o.active ? "Active" : "Suspended"}</td>
                <td>{o.is_demo ? <span className="muted">Demo</span> : (
                  <ActionForm action={orgActiveAction}>
                    <input type="hidden" name="id" value={o.id} /><input type="hidden" name="active" value={String(!o.active)} />
                    <button className="button small">{o.active ? "Suspend" : "Activate"}</button>
                  </ActionForm>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
      <div className="two">
        <section className="card">
          <h2>Add a partner</h2>
          <ActionForm action={createOrgAction}>
            <label className="field">Organization name<input name="name" required minLength={3} maxLength={80} /></label>
            <label className="field">Sector<select name="sector">{SECTORS.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="field">Email for their account<input name="email" type="email" required maxLength={200} /></label>
            <label className="field">Account type
              <select name="role"><option value="analyst">SOC Analyst: can report threats</option><option value="member">SME Member: can only receive</option></select>
            </label>
            <button className="button primary">Add partner</button>
          </ActionForm>
        </section>
        <section className="card">
          <h2>Allowlist</h2>
          <p className="muted">These can never be blocked. Google, bKash, gov.bd and other major services are always protected.</p>
          <ul className="plain">
            {allowlist.map((a) => (
              <li key={a.value}><div className="row">
                <span><b className="mono">{a.value}</b> <span className="muted">{a.reason}</span></span>
                <ActionForm action={removeAllowlistAction}><input type="hidden" name="value" value={a.value} /><button className="button small">Remove</button></ActionForm>
              </div></li>
            ))}
          </ul>
          <ActionForm action={addAllowlistAction}>
            <label className="field">IP address or domain<input name="value" required maxLength={300} className="mono" /></label>
            <label className="field">Reason<input name="reason" required minLength={3} maxLength={200} /></label>
            <button className="button">Add to allowlist</button>
          </ActionForm>
        </section>
      </div>
      <section className="card">
        <h2>Audit log</h2>
        {audit.brokenAt === null
          ? <p className="good">Checked: every entry matches its hash, so no change was detected.</p>
          : <p className="bad">Warning: entry {audit.brokenAt} was changed or removed.</p>}
        <div className="table-wrap"><table>
          <thead><tr><th>#</th><th>Time</th><th>Who</th><th>Action</th><th>Detail</th><th>Hash</th></tr></thead>
          <tbody>{audit.entries.map((e) => (
            <tr key={e.seq}><td>{e.seq}</td><td>{time.format(new Date(e.at))}</td><td>{e.actor}</td><td>{e.action}</td><td>{e.detail}</td><td className="mono">{e.hash.slice(0, 10)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section className="card">
        <h2>Reset the demo</h2>
        <p>Removes everything added during testing and puts the made-up starting data back.</p>
        <ActionForm action={resetDemoAction} confirm="Delete all added data and reset the demo?"><button className="button danger">Reset demo data</button></ActionForm>
      </section>
    </>
  );
}
