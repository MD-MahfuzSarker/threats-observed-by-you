/**
 * Hash-chained audit log. Each entry includes the hash of the one before it, so
 * editing or deleting an old entry breaks the chain. That makes tampering visible;
 * it does not stop someone who can rewrite the whole database.
 */
import { createHash } from "node:crypto";
import type { Queryable } from "./db.ts";

export interface AuditEntry {
  seq: number;
  at: string;
  actor: string;
  action: string;
  detail: string;
  prev_hash: string;
  hash: string;
}

const GENESIS = "0".repeat(64);
const AUDIT_LOCK = 726001;

function entryHash(e: Omit<AuditEntry, "hash">): string {
  return createHash("sha256")
    .update(JSON.stringify([e.seq, e.at, e.actor, e.action, e.detail, e.prev_hash]))
    .digest("hex");
}

/** Call this inside a transaction, so that the lock keeps entries in order. */
export async function appendAudit(q: Queryable, actor: string, action: string, detail: string, at = new Date()) {
  await q.query("SELECT pg_advisory_xact_lock($1)", [AUDIT_LOCK]);
  const [last] = await q.query<{ seq: number; hash: string }>("SELECT seq, hash FROM audit_log ORDER BY seq DESC LIMIT 1");
  const entry = {
    seq: (last?.seq ?? 0) + 1,
    at: at.toISOString(),
    actor,
    action,
    detail,
    prev_hash: last?.hash ?? GENESIS,
  };
  await q.query(
    "INSERT INTO audit_log (seq, at, actor, action, detail, prev_hash, hash) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [entry.seq, entry.at, entry.actor, entry.action, entry.detail, entry.prev_hash, entryHash(entry)],
  );
}

/** Returns the number of the first broken entry, or null when the chain is intact. */
export async function findBrokenEntry(q: Queryable): Promise<number | null> {
  const entries = await q.query<AuditEntry>("SELECT * FROM audit_log ORDER BY seq");
  let prev = GENESIS;
  for (const [index, entry] of entries.entries()) {
    if (entry.seq !== index + 1 || entry.prev_hash !== prev || entry.hash !== entryHash(entry)) return entry.seq;
    prev = entry.hash;
  }
  return null;
}
