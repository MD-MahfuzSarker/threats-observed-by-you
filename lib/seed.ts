/** Made-up demo data. IPs come from the RFC 5737 documentation ranges and domains end in .example. */
import { appendAudit } from "./audit.ts";
import { hashPassword } from "./crypto.ts";
import type { Database, Queryable } from "./db.ts";
import { DEMO_ACCOUNTS } from "./demo.ts";
import { CATEGORY_INFO, type Category, type IndicatorType, type Sector } from "./types.ts";

const ORGS: [string, Sector][] = [
  ["Demo Hospital A", "Healthcare"],
  ["Demo Hospital B", "Healthcare"],
  ["Demo Clinic C", "Healthcare"],
  ["Demo University A", "Education"],
  ["Demo University B", "Education"],
  ["Demo College C", "Education"],
  ["Demo Bank A", "FinTech"],
  ["Demo Bank B", "FinTech"],
  ["Demo Wallet C", "FinTech"],
  ["Demo Online Shop", "E-commerce"],
  ["Demo Marketplace", "E-commerce"],
];

interface SeedThreat {
  type: IndicatorType;
  value: string;
  category: Category;
  status: "pending" | "verified" | "rejected";
  hoursAgo: number;
  orgs: string[];
  evidence: string;
}

const THREATS: SeedThreat[] = [
  { type: "ip", value: "203.0.113.10", category: "sql_injection", status: "verified", hoursAgo: 5, orgs: ["Demo Bank A", "Demo University A", "Demo Hospital B"], evidence: "12 requests with SQL keywords in the search box" },
  { type: "ip", value: "198.51.100.23", category: "brute_force", status: "verified", hoursAgo: 20, orgs: ["Demo Bank B", "Demo Wallet C"], evidence: "240 failed logins in 10 minutes: POST /login" },
  { type: "domain", value: "fake-wallet-login.example", category: "phishing", status: "verified", hoursAgo: 30, orgs: ["Demo Wallet C", "Demo Online Shop"], evidence: "Copy of a wallet login page, sent to customers by SMS" },
  { type: "ip", value: "192.0.2.44", category: "scanner", status: "verified", hoursAgo: 52, orgs: ["Demo University B"], evidence: "Automated scanner looking for old plugins" },
  { type: "sha256", value: "9f2c".repeat(16), category: "malware", status: "verified", hoursAgo: 75, orgs: ["Demo Hospital B", "Demo Clinic C"], evidence: "Email attachment named invoice (made-up hash)" },
  { type: "domain", value: "exam-result-check.example", category: "phishing", status: "verified", hoursAgo: 100, orgs: ["Demo University A", "Demo College C"], evidence: "Fake exam result page asking for student passwords" },
  { type: "ip", value: "198.51.100.77", category: "path_traversal", status: "pending", hoursAgo: 3, orgs: ["Demo Marketplace", "Demo Bank A"], evidence: "Tried to read system files through a download link" },
  { type: "ip", value: "203.0.113.99", category: "xss", status: "pending", hoursAgo: 8, orgs: ["Demo Online Shop"], evidence: "Script tag placed in a product review" },
  { type: "domain", value: "bonus-offer-claim.example", category: "phishing", status: "pending", hoursAgo: 11, orgs: ["Demo Bank B", "Demo Marketplace"], evidence: "Fake bonus page asking for a PIN" },
  { type: "ip", value: "192.0.2.150", category: "scanner", status: "rejected", hoursAgo: 60, orgs: ["Demo College C"], evidence: "Turned out to be the college's own uptime monitor" },
];

const HOUR = 3_600_000;
const SYSTEM = "system (demo data)";

async function insertDemoData(q: Queryable) {
  const orgIds = new Map<string, number>();
  for (const [name, sector] of ORGS) {
    const [org] = await q.query<{ id: number }>(
      `INSERT INTO orgs (name, sector, is_demo) VALUES ($1,$2,TRUE)
       ON CONFLICT (name) DO UPDATE SET active = TRUE, is_demo = TRUE RETURNING id`,
      [name, sector],
    );
    orgIds.set(name, org.id);
  }
  for (const a of DEMO_ACCOUNTS) {
    await q.query(
      `INSERT INTO users (email, name, password_hash, role, org_id, is_demo) VALUES ($1,$2,$3,$4,$5,TRUE)
       ON CONFLICT (email) DO NOTHING`,
      [a.email, a.name, await hashPassword(a.password), a.role, a.org ? orgIds.get(a.org) : null],
    );
  }
  const now = Date.now();
  await appendAudit(q, SYSTEM, "demo.loaded", `${THREATS.length} made-up threats added`, new Date(now));
  for (const t of THREATS) {
    const seen = new Date(now - t.hoursAgo * HOUR);
    const { severity } = CATEGORY_INFO[t.category];
    const [row] = await q.query<{ id: number }>(
      `INSERT INTO indicators (type, value, category, severity, status, note, first_seen, last_seen, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        t.type, t.value, t.category, severity, t.status,
        t.status === "rejected" ? "False positive: a known monitoring tool." : "",
        new Date(seen.getTime() - (t.orgs.length - 1) * 2 * HOUR), seen,
        t.status === "verified" ? new Date(now + 14 * 24 * HOUR) : null,
      ],
    );
    for (const [index, org] of t.orgs.entries()) {
      await q.query(
        "INSERT INTO reports (indicator_id, org_id, category, severity, evidence, created_at) VALUES ($1,$2,$3,$4,$5,$6)",
        [row.id, orgIds.get(org), t.category, severity, t.evidence, new Date(seen.getTime() - index * 2 * HOUR)],
      );
    }
  }
}

const SEED_LOCK = 726002;

export async function seedIfEmpty(db: Database): Promise<void> {
  await db.tx(async (q) => {
    await q.query("SELECT pg_advisory_xact_lock($1)", [SEED_LOCK]);
    const [{ count }] = await q.query<{ count: number }>("SELECT count(*)::int AS count FROM users");
    if (count === 0) await insertDemoData(q);
  });
}

/** Puts everything back to the starting demo data. Demo users stay signed in. */
export async function resetDemo(q: Queryable, actor: string): Promise<void> {
  for (const table of ["indicators", "allowlist", "api_keys", "audit_log"]) await q.query(`DELETE FROM ${table}`);
  await q.query("DELETE FROM users WHERE NOT is_demo");
  await q.query("DELETE FROM orgs WHERE NOT is_demo");
  await insertDemoData(q);
  await appendAudit(q, actor, "demo.reset", "Demo data was reset");
}
