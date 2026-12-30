import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { PROJECT } from "@/lib/project";
import { MIN_SECTOR_SIZE } from "@/lib/score";
import { ROLE_LABEL } from "@/lib/types";

export const metadata: Metadata = { title: "Docs" };

export default function Docs() {
  return (
    <>
      <SiteHeader><nav aria-label="Main"><Link href="/login">Sign in</Link></nav></SiteHeader>
      <main className="narrow docs">
        <h1>{PROJECT.name}: {PROJECT.fullName}</h1>
        <p>Team: <b>{PROJECT.teamName}</b> ({PROJECT.team}){PROJECT.repo && <> · <a href={PROJECT.repo}>Source code</a></>}</p>

        <h2 id="overview">Overview</h2>
        <p><b>Domain C, SDG 17, UN target 17.17:</b> encourage effective public, public-private and civil society partnerships.</p>
        <p><b>Who has the problem:</b> hospitals, universities, FinTech companies and small shops in Bangladesh. An organization that is attacked may stay quiet to protect its name, so others do not learn about the same attacker in time.</p>
        <p><b>What the app does:</b> TOY stands for {PROJECT.fullName}. An analyst scans a server log, shares the attacker&apos;s address without the organization&apos;s name, a verifier approves it, and every partner can download a firewall rule that blocks it.</p>

        <h2 id="logins">Demo logins</h2>
        <p>The <Link href="/login">sign-in page</Link> also has a one-click button for each role.</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Role</th><th>Email</th><th>Password</th><th>Can do</th></tr></thead>
          <tbody>{DEMO_ACCOUNTS.map((a) => (
            <tr key={a.role}><td>{ROLE_LABEL[a.role]}</td><td><code>{a.email}</code></td><td><code>{a.password}</code></td><td>{a.can}</td></tr>
          ))}</tbody>
        </table></div>

        <h2 id="try">Test it in two minutes</h2>
        <ol>
          <li>Sign in as <b>SOC Analyst</b>, open Scan &amp; share and choose the sample &quot;Web attack&quot;. Three attacks are found.</li>
          <li>Choose <b>Share anonymously</b>, then sign out.</li>
          <li>Sign in as <b>Threat Verifier</b>, open <code>203.0.113.55</code> and approve it.</li>
          <li>Sign in as <b>SME Member</b> and open Firewall rules. The address is now in the list.</li>
          <li>Sign in as <b>Alliance Admin</b> to see the audit log. &quot;Reset demo data&quot; puts everything back.</li>
        </ol>

        <h2 id="simulated">What is simulated</h2>
        <ul>
          <li>All starting organizations, reports, logs, file hashes and charts are made up. IP addresses come from ranges reserved for documentation (RFC 5737) and domains end in <code>.example</code>.</li>
          <li>Scanning, redaction, scoring, review, rule files, the API and the audit log really work.</li>
          <li>No real organization is connected, and the app does not change any firewall by itself.</li>
        </ul>

        <h2 id="privacy">Privacy and safety</h2>
        <ul>
          <li>Logs are scanned in the browser. Only the findings you choose are sent.</li>
          <li>Emails, phone numbers, long numbers, passwords, tokens, internal addresses and your organization&apos;s name are removed from the text. This uses patterns and can miss something, so read the text before you share it.</li>
          <li>Partners never see a reporter&apos;s name. The sector is shown only when at least {MIN_SECTOR_SIZE} active partners belong to it.</li>
          <li>The reporter is anonymous to partners, not to the platform: administrators can see who reported what, to stop abuse.</li>
          <li>Private addresses and major services such as gov.bd cannot be reported. Nothing is blocked without a verifier&apos;s approval, and every block expires.</li>
        </ul>

        <h2 id="score">Confidence score</h2>
        <p>20 points for each partner that reported the threat (at most 40), 10 when two or more sectors saw it, and 50 when a verifier approved it. The score is a guide and not a probability.</p>

        <h2 id="api">API</h2>
        <p>Create a key on the Firewall rules page and send it as <code>Authorization: Bearer YOUR_KEY</code>. The limit is 60 requests a minute.</p>
        <div className="table-wrap"><table><tbody>
          <tr><td><code>GET /api/v1/iocs</code></td><td>Verified threats as JSON</td></tr>
          <tr><td><code>GET /api/v1/firewall-export?format=nginx</code></td><td>Rule file: nginx, iptables, ufw, cloudflare, hosts or json</td></tr>
          <tr><td><code>GET /api/health</code></td><td>Shows whether the app and database work. No key needed.</td></tr>
        </tbody></table></div>

        <h2 id="setup">System setup</h2>
        <p>You need Node.js 22.18 or newer. No database is needed on your own computer.</p>
        <pre>{"npm ci\nnpm run dev        # open http://localhost:3000\nnpm test           # run the automated tests\nnpm run typecheck"}</pre>
        <p>In production the app runs on Vercel with a Neon Postgres database. The README has the full steps.</p>

        <h2 id="disclosure">Third-party and AI disclosure</h2>
        <ul>
          <li><b>Generative AI:</b> Claude Code (Anthropic) wrote the application code, tests, sample data, Bangla advice text and documentation. AI chat tools also helped to develop the idea.</li>
          {PROJECT.teamWork.map((w) => <li key={w}><b>Team:</b> {w}</li>)}
          <li><b>Libraries:</b> Next.js, React, node-postgres (pg), PGlite, Zod, Lucide icons, TypeScript and Vitest.</li>
          <li><b>Hosting services:</b> Vercel runs the app and Neon hosts the Postgres database. GitHub stores the source code.</li>
          <li><b>Font:</b> Hind Siliguri, from Google Fonts.</li>
          <li><b>Reference:</b> attack technique numbers come from MITRE ATT&amp;CK. No outside dataset or AI service is used while the app runs.</li>
        </ul>

        <h2 id="limits">Known limitations</h2>
        <ul>
          <li>The scanner uses fixed patterns. It can miss new or hidden attacks and can sometimes flag a harmless request.</li>
          <li>It reads the Nginx and Apache combined log format only, up to 10,000 lines at a time.</li>
          <li>Attackers change addresses, and one address can be shared by many people. This is why blocks expire.</li>
          <li>The audit log shows if an entry was changed, but cannot stop someone who controls the whole database.</li>
          <li>The advice is general and does not replace a security professional.</li>
        </ul>
      </main>
    </>
  );
}
