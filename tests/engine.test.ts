import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isAllowlisted, normalizeIndicator } from "@/lib/indicators";
import { redact } from "@/lib/redact";
import { generateRules, RULE_FORMATS, type RuleItem } from "@/lib/rules";
import { decodeRequest, parseLogTime, scanLog } from "@/lib/scanner";
import { confidence, isEarlyWarning, partnerAlias } from "@/lib/score";

const sample = (name: string) => readFileSync(`public/samples/${name}`, "utf8");
const found = (text: string) => scanLog(text).findings.map((f) => `${f.ip} ${f.category}`).sort();

describe("log scanner", () => {
  it("finds each attack in the web sample", () => {
    expect(found(sample("web-attack.log"))).toEqual([
      "192.0.2.88 path_traversal",
      "198.51.100.61 xss",
      "203.0.113.55 sql_injection",
    ]);
  });

  it("finds brute force and scanners, but not one mistyped password", () => {
    expect(found(sample("login-attack.log"))).toEqual(["192.0.2.71 scanner", "198.51.100.142 brute_force"]);
  });

  it("reports nothing for normal traffic", () => {
    const result = scanLog(sample("normal-traffic.log"));
    expect(result.findings).toEqual([]);
    expect(result.parsedLines).toBe(18);
  });

  it("ignores slow failed logins and counts unreadable lines", () => {
    const slow = Array.from(
      { length: 6 },
      (_, i) => `192.0.2.1 - - [30/Dec/2026:1${i}:00:00 +0600] "POST /login HTTP/1.1" 401 5 "-" "x"`,
    );
    const result = scanLog([...slow, "not a log line"].join("\n"));
    expect(result.findings).toEqual([]);
    expect(result.skippedLines).toBe(1);
  });

  it("removes personal data from the evidence", () => {
    const evidence = scanLog(sample("web-attack.log")).findings.map((f) => f.evidence).join("\n");
    expect(evidence).toContain("[EMAIL]");
    expect(evidence).toContain("[SECRET]");
    expect(evidence).not.toMatch(/patient1|abc123demo/);
  });

  it("stays fast on hostile input", () => {
    const nasty = `192.0.2.1 - - [30/Dec/2026:10:00:00 +0600] "GET /?q=${"'%20or%20".repeat(400)}${"<".repeat(900)} HTTP/1.1" 200 5 "-" "x"`;
    const start = performance.now();
    scanLog(Array(300).fill(nasty).join("\n"));
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it("decodes double encoding and reads log times", () => {
    expect(decodeRequest("%2527%2520x%zz")).toBe("' x%zz");
    expect(parseLogTime("30/Dec/2026:18:00:00 +0600")).toBe(Date.UTC(2026, 11, 30, 12));
    expect(parseLogTime("30/Foo/2026:18:00:00 +0600")).toBeNull();
  });
});

describe("redaction", () => {
  it.each([
    ["mail a.b@site.example now", "mail [EMAIL] now"],
    ["call +8801712345678", "call [PHONE]"],
    ["nid 1234567890123", "nid [NUMBER]"],
    ["?password=hunter2&x=1", "?password=[SECRET]&x=1"],
    ["from 192.168.1.5 to 203.0.113.9", "from [INTERNAL-IP] to 203.0.113.9"],
    ["Bearer abcdef123456", "Bearer [SECRET]"],
  ])("cleans %s", (input, expected) => expect(redact(input)).toBe(expected));

  it("hides the reporter's own name", () => {
    expect(redact("GET /demo-hospital-a/login", "Demo Hospital A")).toBe("GET /[ORG]/login");
  });
});

describe("indicators", () => {
  it("cleans valid values", () => {
    expect(normalizeIndicator("domain", " Bad-Site[.]Example ")).toBe("bad-site.example");
    expect(normalizeIndicator("ip", "2001:DB8:0:0::1")).toBe("2001:db8::1");
  });

  it.each([
    ["ip", "192.168.0.1"], ["ip", "127.0.0.1"], ["ip", "::1"], ["ip", "::ffff:10.0.0.1"], ["ip", "999.1.1.1"],
    ["ip", "203.0.113.5; reboot"], ["ip", "0.0.0.0/0"], ["domain", "com.bd"], ["domain", "a.example\nevil"],
    ["domain", "http://x.example"], ["sha256", "abc"],
  ] as const)("refuses %s %j", (type, value) => expect(() => normalizeIndicator(type, value)).toThrow());

  it("protects important services and their subdomains", () => {
    expect(isAllowlisted("8.8.8.8")).toBe(true);
    expect(isAllowlisted("www.bkash.com")).toBe(true);
    expect(isAllowlisted("fake-bkash.com")).toBe(false);
    expect(isAllowlisted("cdn.partner.example", ["partner.example"])).toBe(true);
  });
});

describe("rules", () => {
  const item = (type: RuleItem["type"], value: string): RuleItem => ({ type, value, category: "scanner", expires_at: "x" });
  const items = [item("ip", "203.0.113.7"), item("ip", "2001:db8::7"), item("domain", "bad.example")];
  const now = new Date("2026-12-30T12:00:00Z");

  it("writes the right syntax for each tool", () => {
    expect(generateRules("nginx", items, now)).toContain("deny 203.0.113.7;\ndeny 2001:db8::7;");
    expect(generateRules("iptables", items, now)).toContain("ip6tables -A TOYBLOCK -s 2001:db8::7 -j DROP");
    expect(generateRules("cloudflare", items, now)).toBe("(ip.src in {203.0.113.7 2001:db8::7})\n");
    expect(generateRules("hosts", items, now)).toContain("0.0.0.0 bad.example");
    expect(JSON.parse(generateRules("json", items, now)).count).toBe(3);
  });

  it("never lets a command into a script", () => {
    for (const format of RULE_FORMATS) {
      expect(generateRules(format, [item("ip", "203.0.113.7; rm -rf /"), item("domain", "$(id).example")], now)).not.toMatch(/rm -rf|\$\(id\)/);
    }
  });
});

describe("confidence", () => {
  it("adds up as documented", () => {
    expect(confidence({ partners: 1, sectors: 1, verified: false })).toBe(20);
    expect(confidence({ partners: 5, sectors: 3, verified: true })).toBe(100);
    expect(isEarlyWarning(1)).toBe(false);
    expect(isEarlyWarning(2)).toBe(true);
  });

  it("names a sector only when enough partners share it", () => {
    expect(partnerAlias("Healthcare", 3)).toBe("Verified Healthcare partner");
    expect(partnerAlias("E-commerce", 2)).toBe("Verified alliance partner");
  });
});
