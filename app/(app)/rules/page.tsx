import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { apiKeyAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { getDb } from "@/lib/db";
import { FORMAT_INFO, generateRules, RULE_FORMATS } from "@/lib/rules";
import { activeRuleItems, apiKeyInfo } from "@/lib/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Firewall rules" };

export default async function Rules({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const wanted = (await searchParams).format;
  const format = RULE_FORMATS.find((f) => f === wanted) ?? "nginx";
  const info = FORMAT_INFO[format];
  const db = await getDb();
  const text = generateRules(format, await activeRuleItems(db), new Date());
  const key = user.org_id ? await apiKeyInfo(db, user) : null;
  return (
    <>
      <div className="page-head">
        <h1>Firewall rules</h1>
        <p className="muted">Only threats approved by a verifier are included, and each one leaves the list when it expires.</p>
      </div>
      <nav className="tabs" aria-label="Rule format">
        {RULE_FORMATS.map((f) => <Link key={f} href={`/rules?format=${f}`} aria-current={f === format ? "page" : undefined}>{FORMAT_INFO[f].label}</Link>)}
      </nav>
      <section className="card">
        <p><b>Includes:</b> {info.uses}. {info.help}</p>
        <pre tabIndex={0} aria-label={`${info.label} rules`}>{text || "The blocklist is empty."}</pre>
        <div className="row">
          <a className="button primary" href={`/api/v1/firewall-export?format=${format}`} download><Download size={16} aria-hidden /> Download {info.file}</a>
          <CopyButton text={text} />
        </div>
      </section>
      {user.org_id && (
        <section className="card">
          <h2>Update automatically</h2>
          <p>Your server can fetch the newest list on a schedule with an API key. Check the file before you load it.</p>
          <pre>{`curl -fsS -H "Authorization: Bearer YOUR_KEY" \\\n  "https://YOUR-SITE/api/v1/firewall-export?format=${format}" -o ${info.file}`}</pre>
          {key && <p className="muted">Current key ends in <code>{key.hint}</code>. {key.last_used_at ? "It has been used." : "It has not been used yet."}</p>}
          <ActionForm action={apiKeyAction} confirm={key ? "Your current key will stop working. Continue?" : undefined}>
            <button className="button">{key ? "Replace API key" : "Create API key"}</button>
          </ActionForm>
        </section>
      )}
    </>
  );
}
