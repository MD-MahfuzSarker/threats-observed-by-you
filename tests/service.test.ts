import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { findBrokenEntry } from "@/lib/audit";
import { openPglite, prepare, type Database } from "@/lib/db";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import * as s from "@/lib/service";
import type { Role, User } from "@/lib/types";

let db: Database;
const users = {} as Record<Role, User>;

beforeAll(async () => {
  db = await openPglite();
  await prepare(db);
  await prepare(db); // Running setup twice must be harmless.
  for (const a of DEMO_ACCOUNTS) {
    const token = await s.signIn(db, a.email, a.password, "test");
    users[a.role] = (await s.userFromSession(db, token))!;
  }
});
beforeEach(() => s.resetDemoData(db, users.admin));
afterAll(() => db.close());

const report = (value: string, evidence = "test") =>
  ({ type: "ip", value, category: "scanner", severity: "medium", evidence }) as const;
const find = async (value: string) => (await s.listThreats(db, { search: value }))[0];
const blocked = async () => (await s.activeRuleItems(db)).map((i) => i.value);

describe("sign in", () => {
  it("refuses wrong passwords, then limits attempts", async () => {
    for (let i = 0; i < 10; i++) await expect(s.signIn(db, "x@demo.example", "bad", "ip1")).rejects.toThrow("Wrong email");
    await expect(s.signIn(db, "x@demo.example", "bad", "ip1")).rejects.toThrow("Too many");
  });

  it("ends a session on sign out", async () => {
    const [a] = DEMO_ACCOUNTS;
    const token = await s.signIn(db, a.email, a.password, "ip2");
    await s.signOut(db, token);
    expect(await s.userFromSession(db, token)).toBeNull();
  });
});

describe("sharing a threat", () => {
  it("goes from report to approval to blocklist", async () => {
    await s.submitReports(db, users.analyst, [report("203.0.113.200", "Demo Hospital A: a@b.example")]);
    const threat = await find("203.0.113.200");
    expect(threat).toMatchObject({ status: "pending", confidence: 20 });
    expect(await blocked()).not.toContain("203.0.113.200");

    await s.reviewThreat(db, users.verifier, { id: threat.id, decision: "verified", days: 7, note: "" });
    expect(await blocked()).toContain("203.0.113.200");

    const seen = await s.getThreat(db, users.member, threat.id);
    expect(seen!.reports).toEqual([
      { id: expect.any(Number), alias: "Verified Healthcare partner", mine: false, evidence: "[ORG]: [EMAIL]", day: expect.any(String) },
    ]);
  });

  it("does not count the same organization twice", async () => {
    await s.submitReports(db, users.analyst, [report("203.0.113.201")]);
    expect(await s.submitReports(db, users.analyst, [report("203.0.113.201")])).toEqual({ added: 0, duplicates: 1 });
    expect((await find("203.0.113.201")).partners).toBe(1);
  });

  it("hides the sector when it has too few partners", async () => {
    const { id } = await find("203.0.113.99");
    expect((await s.getThreat(db, users.analyst, id))!.reports[0].alias).toBe("Verified alliance partner");
  });

  it("saves nothing when one item is not allowed", async () => {
    await expect(s.submitReports(db, users.analyst, [report("203.0.113.202"), report("8.8.8.8")])).rejects.toThrow("allowlist");
    expect(await find("203.0.113.202")).toBeUndefined();
  });

  it("drops expired threats and reopens them when reported again", async () => {
    await db.query("UPDATE indicators SET expires_at = now() - interval '1 hour' WHERE value = '192.0.2.44'");
    expect((await find("192.0.2.44")).status).toBe("expired");
    expect(await blocked()).not.toContain("192.0.2.44");
    await s.submitReports(db, users.analyst, [report("192.0.2.44")]);
    expect((await find("192.0.2.44")).status).toBe("pending");
  });
});

describe("permissions", () => {
  it("keeps each role to its own work", async () => {
    const { id } = await find("203.0.113.99");
    const review = { id, decision: "verified", days: 7, note: "" } as const;
    for (const role of ["analyst", "member", "admin"] as const) {
      await expect(s.reviewThreat(db, users[role], review)).rejects.toThrow("not allowed");
    }
    for (const role of ["member", "verifier", "admin"] as const) {
      await expect(s.submitReports(db, users[role], [report("203.0.113.5")])).rejects.toThrow("not allowed");
    }
    for (const role of ["analyst", "member", "verifier"] as const) {
      await expect(s.listOrgs(db, users[role])).rejects.toThrow("not allowed");
      await expect(s.auditView(db, users[role])).rejects.toThrow("not allowed");
      await expect(s.resetDemoData(db, users[role])).rejects.toThrow("not allowed");
    }
  });
});

describe("admin", () => {
  it("adds a partner that can sign in until it is suspended", async () => {
    const input = { name: "New Shop", sector: "E-commerce", email: "new@shop.example", role: "member" } as const;
    const password = await s.createOrg(db, users.admin, input);
    const token = await s.signIn(db, input.email, password, "ip3");
    const org = (await s.listOrgs(db, users.admin)).find((o) => o.name === "New Shop")!;
    await s.setOrgActive(db, users.admin, org.id, false);
    expect(await s.userFromSession(db, token)).toBeNull();
    await expect(s.signIn(db, input.email, password, "ip3")).rejects.toThrow("suspended");
    await expect(s.createOrg(db, users.admin, input)).rejects.toThrow("already exists");
  });

  it("cannot suspend the demo organizations", async () => {
    await expect(s.setOrgActive(db, users.admin, users.analyst.org_id!, false)).rejects.toThrow("Demo organizations");
  });

  it("removes allowlisted values from the blocklist", async () => {
    expect(await blocked()).toContain("203.0.113.10");
    await s.addAllowlist(db, users.admin, "203.0.113.10", "ours");
    expect(await blocked()).not.toContain("203.0.113.10");
  });

  it("notices when the audit log is changed", async () => {
    expect(await findBrokenEntry(db)).toBeNull();
    await db.query("UPDATE audit_log SET detail = 'changed' WHERE seq = 1");
    expect(await findBrokenEntry(db)).toBe(1);
  });
});

describe("API keys", () => {
  it("accepts only the newest key", async () => {
    const first = await s.createApiKey(db, users.member);
    const second = await s.createApiKey(db, users.member);
    expect(await s.orgFromApiKey(db, first)).toBeNull();
    expect(await s.orgFromApiKey(db, second)).toBe(users.member.org_id);
  });
});
