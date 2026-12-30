/** Everything the app can do, with permission checks. Pages, forms and the API all go through here. */
import { appendAudit, findBrokenEntry, type AuditEntry } from "./audit.ts";
import { hashPassword, hashToken, randomToken, verifyPassword } from "./crypto.ts";
import type { Database, Queryable } from "./db.ts";
import { isAllowlisted, normalizeIndicator } from "./indicators.ts";
import { redact } from "./redact.ts";
import type { RuleItem } from "./rules.ts";
import { confidence, partnerAlias } from "./score.ts";
import { resetDemo } from "./seed.ts";
import {
  maxSeverity, UserError,
  type Category, type IndicatorType, type Role, type Sector, type Severity, type Status, type User,
} from "./types.ts";

function requireRole(user: User, ...roles: Role[]) {
  if (!roles.includes(user.role)) throw new UserError("Your role is not allowed to do this.");
}

// ---------- Rate limits ----------

/** Counts one use of `key`. Throws once it has been used more than `max` times in the window. */
export async function rateLimit(q: Queryable, key: string, max: number, seconds: number): Promise<void> {
  const [row] = await q.query<{ count: number }>(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES ($1, 1, now() + $2 * interval '1 second')
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.count + 1 END,
       reset_at = CASE WHEN rate_limits.reset_at < now() THEN excluded.reset_at ELSE rate_limits.reset_at END
     RETURNING count`,
    [key, seconds],
  );
  if (row.count > max) throw new UserError("Too many attempts. Please wait a few minutes and try again.");
}

// ---------- Sign in ----------

export const SESSION_HOURS = 12;

const USER_COLUMNS = "u.id, u.email, u.name, u.role, u.org_id, o.name AS org_name, o.sector";

export async function signIn(db: Database, email: string, password: string, ip: string) {
  const address = email.trim().toLowerCase();
  const limitKey = `login:${ip}:${address}`;
  await rateLimit(db, limitKey, 10, 900);
  const [row] = await db.query<User & { password_hash: string; active: boolean | null }>(
    `SELECT ${USER_COLUMNS}, u.password_hash, o.active FROM users u LEFT JOIN orgs o ON o.id = u.org_id WHERE u.email = $1`,
    [address],
  );
  // Do the same slow work for unknown emails, so timing does not reveal who has an account.
  const ok = await verifyPassword(password, row?.password_hash ?? `${"00".repeat(16)}:${"00".repeat(64)}`);
  if (!row || !ok) throw new UserError("Wrong email or password.");
  if (row.active === false) throw new UserError("This organization is suspended. Contact the alliance admin.");
  const token = randomToken();
  await db.query("DELETE FROM sessions WHERE expires_at < now()");
  await db.query("DELETE FROM rate_limits WHERE key = $1 OR reset_at < now()", [limitKey]);
  await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2, now() + $3 * interval '1 hour')", [
    hashToken(token), row.id, SESSION_HOURS,
  ]);
  return token;
}

export async function userFromSession(q: Queryable, token: string): Promise<User | null> {
  const [user] = await q.query<User>(
    `SELECT ${USER_COLUMNS} FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN orgs o ON o.id = u.org_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND o.active IS NOT FALSE`,
    [hashToken(token)],
  );
  return user ?? null;
}

export async function signOut(q: Queryable, token: string): Promise<void> {
  await q.query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
}

// ---------- Threats ----------

export interface Threat {
  id: number;
  type: IndicatorType;
  value: string;
  category: Category;
  severity: Severity;
  status: Status;
  note: string;
  first_seen: Date;
  last_seen: Date;
  expires_at: Date | null;
  partners: number;
  sectors: number;
  confidence: number;
}

const THREAT_SELECT = `
  SELECT i.id, i.type, i.value, i.category, i.severity, i.note, i.first_seen, i.last_seen, i.expires_at,
    CASE WHEN i.status = 'verified' AND i.expires_at < now() THEN 'expired' ELSE i.status END AS status,
    count(DISTINCT r.org_id)::int AS partners, count(DISTINCT o.sector)::int AS sectors
  FROM indicators i LEFT JOIN reports r ON r.indicator_id = i.id LEFT JOIN orgs o ON o.id = r.org_id`;

function withConfidence(row: Omit<Threat, "confidence">): Threat {
  return { ...row, confidence: confidence({ ...row, verified: row.status === "verified" }) };
}

export async function listThreats(q: Queryable, filter: { status?: Status; search?: string } = {}): Promise<Threat[]> {
  const rows = await q.query<Omit<Threat, "confidence">>(
    `SELECT * FROM (${THREAT_SELECT} GROUP BY i.id) t
     WHERE ($1::text IS NULL OR status = $1) AND ($2::text IS NULL OR strpos(value, $2) > 0)
     ORDER BY last_seen DESC, id DESC LIMIT 200`,
    [filter.status ?? null, filter.search?.trim().toLowerCase() || null],
  );
  return rows.map(withConfidence);
}

export interface PublicReport {
  id: number;
  alias: string;
  mine: boolean;
  evidence: string;
  day: string;
}

export async function getThreat(q: Queryable, user: User, id: number) {
  const [row] = await q.query<Omit<Threat, "confidence">>(`${THREAT_SELECT} WHERE i.id = $1 GROUP BY i.id`, [id]);
  if (!row) return null;
  const reports = await q.query<{ id: number; org_id: number; sector: string; peers: number; evidence: string; day: string }>(
    `SELECT r.id, r.org_id, o.sector, r.evidence, to_char(r.created_at AT TIME ZONE 'Asia/Dhaka', 'DD Mon YYYY') AS day,
       (SELECT count(*)::int FROM orgs p WHERE p.sector = o.sector AND p.active) AS peers
     FROM reports r JOIN orgs o ON o.id = r.org_id WHERE r.indicator_id = $1 ORDER BY r.created_at`,
    [id],
  );
  return {
    threat: withConfidence(row),
    // The organization's name and the exact time never leave this function.
    reports: reports.map((r): PublicReport => ({
      id: r.id,
      alias: partnerAlias(r.sector, r.peers),
      mine: r.org_id === user.org_id,
      evidence: r.evidence,
      day: r.day,
    })),
  };
}

export interface NewReport {
  type: IndicatorType;
  value: string;
  category: Category;
  severity: Severity;
  evidence: string;
}

/** Shares threats without naming the reporter. Returns how many were new for this organization. */
export async function submitReports(db: Database, user: User, items: NewReport[]) {
  requireRole(user, "analyst");
  if (!user.org_id) throw new UserError("Only partner organizations can share threats.");
  await rateLimit(db, `report:${user.id}`, 60, 3600);
  const extra = (await db.query<{ value: string }>("SELECT value FROM allowlist")).map((r) => r.value);
  const clean = items.map((item) => {
    const value = normalizeIndicator(item.type, item.value);
    if (isAllowlisted(value, extra)) throw new UserError(`${value} is on the allowlist, so it cannot be reported.`);
    return { ...item, value, evidence: redact(item.evidence, user.org_name) };
  });
  // A fixed order stops two simultaneous submissions from blocking each other.
  clean.sort((a, b) => a.value.localeCompare(b.value));

  return db.tx(async (q) => {
    let added = 0;
    for (const item of clean) {
      const [indicator] = await q.query<{ id: number; severity: Severity }>(
        `INSERT INTO indicators (type, value, category, severity) VALUES ($1,$2,$3,$4)
         ON CONFLICT (type, value) DO UPDATE SET value = excluded.value RETURNING id, severity`,
        [item.type, item.value, item.category, item.severity],
      );
      const inserted = await q.query(
        `INSERT INTO reports (indicator_id, org_id, category, severity, evidence) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (indicator_id, org_id) DO NOTHING RETURNING id`,
        [indicator.id, user.org_id, item.category, item.severity, item.evidence],
      );
      // New evidence sends rejected or expired threats back to a verifier.
      await q.query(
        `UPDATE indicators SET last_seen = now(), severity = $2,
           status = CASE WHEN status = 'verified' AND expires_at >= now() THEN 'verified' ELSE 'pending' END,
           expires_at = CASE WHEN status = 'verified' AND expires_at >= now() THEN expires_at ELSE NULL END
         WHERE id = $1`,
        [indicator.id, maxSeverity(indicator.severity, item.severity)],
      );
      if (inserted.length) {
        added++;
        await appendAudit(q, user.email, "threat.reported", `${item.type} ${item.value} (${item.category})`);
      }
    }
    return { added, duplicates: clean.length - added };
  });
}

export const BLOCK_DAYS = [7, 14, 30] as const;

export async function reviewThreat(
  db: Database,
  user: User,
  input: { id: number; decision: "verified" | "rejected"; days: number; note: string },
) {
  requireRole(user, "verifier");
  const note = redact(input.note);
  if (input.decision === "rejected" && !note) throw new UserError("Write a short reason when you reject a threat.");
  await db.tx(async (q) => {
    const [row] = await q.query<{ type: string; value: string }>(
      `UPDATE indicators SET status = $2, note = $3,
         expires_at = CASE WHEN $2 = 'verified' THEN now() + $4 * interval '1 day' END
       WHERE id = $1 RETURNING type, value`,
      [input.id, input.decision, note, input.days],
    );
    if (!row) throw new UserError("This threat no longer exists.");
    await appendAudit(q, user.email, `threat.${input.decision}`, `${row.type} ${row.value}`);
  });
}

/** Only verified threats that have not expired may become firewall rules. */
export async function activeRuleItems(q: Queryable): Promise<RuleItem[]> {
  const rows = await q.query<Omit<RuleItem, "expires_at"> & { expires_at: Date }>(
    "SELECT type, value, category, expires_at FROM indicators WHERE status = 'verified' AND expires_at > now() ORDER BY type, value LIMIT 5000",
  );
  return rows.map((r) => ({ ...r, expires_at: r.expires_at.toISOString() }));
}

export async function dashboardStats(q: Queryable) {
  const [totals] = await q.query<{ verified: number; pending: number; reports: number; partners: number }>(
    `SELECT (SELECT count(*)::int FROM indicators WHERE status = 'verified' AND expires_at > now()) AS verified,
            (SELECT count(*)::int FROM indicators WHERE status = 'pending') AS pending,
            (SELECT count(*)::int FROM reports WHERE created_at > now() - interval '7 days') AS reports,
            (SELECT count(*)::int FROM orgs WHERE active) AS partners`,
  );
  const sectors = await q.query<{ label: string; value: number }>(
    `SELECT o.sector AS label, count(*)::int AS value FROM reports r JOIN orgs o ON o.id = r.org_id
     WHERE r.created_at > now() - interval '7 days' GROUP BY o.sector ORDER BY value DESC, label`,
  );
  const categories = await q.query<{ label: Category; value: number }>(
    `SELECT category AS label, count(*)::int AS value FROM reports
     WHERE created_at > now() - interval '7 days' GROUP BY category ORDER BY value DESC, label`,
  );
  return { totals, sectors, categories };
}

// ---------- API keys ----------

export async function createApiKey(db: Database, user: User): Promise<string> {
  requireRole(user, "analyst", "member");
  const key = `toy_${randomToken()}`;
  await db.tx(async (q) => {
    await q.query("DELETE FROM api_keys WHERE org_id = $1", [user.org_id]);
    await q.query("INSERT INTO api_keys (org_id, key_hash, hint) VALUES ($1,$2,$3)", [user.org_id, hashToken(key), key.slice(-4)]);
    await appendAudit(q, user.email, "apikey.created", `Key ending in ${key.slice(-4)}; older keys stopped working`);
  });
  return key;
}

export async function apiKeyInfo(q: Queryable, user: User) {
  const [row] = await q.query<{ hint: string; last_used_at: Date | null }>(
    "SELECT hint, last_used_at FROM api_keys WHERE org_id = $1", [user.org_id],
  );
  return row ?? null;
}

export async function orgFromApiKey(q: Queryable, key: string): Promise<number | null> {
  const [row] = await q.query<{ org_id: number }>(
    `UPDATE api_keys k SET last_used_at = now() FROM orgs o
     WHERE k.key_hash = $1 AND o.id = k.org_id AND o.active RETURNING k.org_id`,
    [hashToken(key)],
  );
  return row?.org_id ?? null;
}

// ---------- Admin ----------

export interface Org {
  id: number;
  name: string;
  sector: Sector;
  active: boolean;
  is_demo: boolean;
  reports: number;
}

export async function listOrgs(q: Queryable, user: User): Promise<Org[]> {
  requireRole(user, "admin");
  return q.query<Org>(
    `SELECT o.id, o.name, o.sector, o.active, o.is_demo, count(r.id)::int AS reports
     FROM orgs o LEFT JOIN reports r ON r.org_id = o.id GROUP BY o.id ORDER BY o.id`,
  );
}

/** Adds a partner and its first account. The password is returned once and never stored in plain text. */
export async function createOrg(
  db: Database,
  user: User,
  input: { name: string; sector: Sector; email: string; role: "analyst" | "member" },
): Promise<string> {
  requireRole(user, "admin");
  const password = randomToken().slice(0, 16);
  const hash = await hashPassword(password);
  await db.tx(async (q) => {
    const [org] = await q.query<{ id: number }>(
      "INSERT INTO orgs (name, sector) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id", [input.name, input.sector],
    );
    if (!org) throw new UserError("An organization with this name already exists.");
    const [account] = await q.query(
      "INSERT INTO users (email, name, password_hash, role, org_id) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",
      [input.email.toLowerCase(), input.name, hash, input.role, org.id],
    );
    if (!account) throw new UserError("An account with this email already exists.");
    await appendAudit(q, user.email, "org.created", `${input.name} (${input.sector})`);
  });
  return password;
}

export async function setOrgActive(db: Database, user: User, id: number, active: boolean) {
  requireRole(user, "admin");
  await db.tx(async (q) => {
    const [org] = await q.query<{ name: string }>(
      "UPDATE orgs SET active = $2 WHERE id = $1 AND NOT is_demo RETURNING name", [id, active],
    );
    if (!org) throw new UserError("Demo organizations cannot be suspended, so the judges' logins keep working.");
    await appendAudit(q, user.email, active ? "org.activated" : "org.suspended", org.name);
  });
}

export async function listAllowlist(q: Queryable) {
  return q.query<{ value: string; reason: string }>("SELECT value, reason FROM allowlist ORDER BY value");
}

/** Allowlisted values are also taken off the live blocklist at once. */
export async function addAllowlist(db: Database, user: User, raw: string, reason: string) {
  requireRole(user, "admin");
  const value = normalizeIndicator(/[a-z]/i.test(raw) && !raw.includes(":") ? "domain" : "ip", raw);
  await db.tx(async (q) => {
    await q.query("INSERT INTO allowlist (value, reason) VALUES ($1,$2) ON CONFLICT (value) DO UPDATE SET reason = excluded.reason", [value, reason]);
    await q.query(
      `UPDATE indicators SET status = 'rejected', expires_at = NULL, note = 'Added to the allowlist by an admin.'
       WHERE type <> 'sha256' AND (value = $1 OR right(value, length($1) + 1) = '.' || $1)`,
      [value],
    );
    await appendAudit(q, user.email, "allowlist.added", value);
  });
}

export async function removeAllowlist(db: Database, user: User, value: string) {
  requireRole(user, "admin");
  await db.tx(async (q) => {
    const removed = await q.query("DELETE FROM allowlist WHERE value = $1 RETURNING value", [value]);
    if (removed.length) await appendAudit(q, user.email, "allowlist.removed", value);
  });
}

export async function auditView(q: Queryable, user: User) {
  requireRole(user, "admin");
  const entries = await q.query<AuditEntry>("SELECT * FROM audit_log ORDER BY seq DESC LIMIT 50");
  return { entries, brokenAt: await findBrokenEntry(q) };
}

export async function resetDemoData(db: Database, user: User) {
  requireRole(user, "admin");
  await db.tx((q) => resetDemo(q, user.email));
}
