import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader>
        <nav aria-label="Main"><Link href="/docs">Docs</Link><Link href="/login">Sign in</Link></nav>
      </SiteHeader>
      <main>
        <section className="hero">
          <h1>When one organization is attacked, warn the rest.</h1>
          <p className="bn" lang="bn">একটি প্রতিষ্ঠান আক্রান্ত হলে বাকিরা যেন আগেই সতর্ক হতে পারে।</p>
          <p>
            Many organizations stay quiet about cyber attacks to protect their name. TOY (Threats Observed by You) lets hospitals, universities,
            shops and FinTech companies share the attacker&apos;s address without telling partners who was attacked. Every partner
            can then block it with a ready-made firewall rule.
          </p>
          <div className="row">
            <Link className="button primary" href="/login">Try the demo</Link>
            <Link className="button" href="/docs">Read the docs</Link>
          </div>
        </section>
        <ol className="flow">
          <li><h2>Scan</h2><p>Open a server log. It is checked in your browser and never uploaded.</p></li>
          <li><h2>Share</h2><p>Names, phone numbers and passwords are removed. Partners do not see who reported it.</p></li>
          <li><h2>Verify</h2><p>A person checks each report, so a false one cannot block a real service.</p></li>
          <li><h2>Block</h2><p>Partners download rules for Nginx, iptables, UFW or Cloudflare, with advice in Bangla.</p></li>
        </ol>
        <p className="muted">A project for UN target 17.17, partnerships. All organizations and threats shown in the demo are made up.</p>
      </main>
    </>
  );
}
