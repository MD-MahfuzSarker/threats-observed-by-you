/**
 * Finds attack patterns in web server access logs (Nginx/Apache "combined" format).
 * It only reads text and never runs it. It works in the browser, so raw logs
 * stay on the partner's own computer.
 */
import { redact } from "./redact.ts";
import { CATEGORY_INFO, type Category, type Severity } from "./types.ts";

export const MAX_LOG_CHARS = 1_000_000;
const MAX_LINES = 10_000;
const MAX_REQUEST = 2_000;

const BRUTE_FORCE_ATTEMPTS = 5;
const BRUTE_FORCE_WINDOW_MS = 5 * 60 * 1000;

export interface Finding {
  ip: string;
  category: Category;
  severity: Severity;
  mitre: string;
  count: number;
  lines: number[];
  evidence: string;
}

export interface ScanResult {
  totalLines: number;
  parsedLines: number;
  skippedLines: number;
  truncated: boolean;
  findings: Finding[];
}

const LINE =
  /^([0-9a-fA-F.:]{3,45}) \S+ \S+ \[([^\]]{1,40})\] "([A-Z]{3,10}) ([^"]*)" (\d{3}) \S+(?: "[^"]*" "([^"]*)")?/;

const REQUEST_PATTERNS: [Category, RegExp[]][] = [
  [
    "sql_injection",
    [
      /\bunion\s{1,10}(?:all\s{1,10})?select\b/i,
      /['"]\s{0,5}(?:or|and)\s{1,5}['"]?\w{1,20}['"]?\s{0,5}=\s{0,5}['"]?\w{1,20}/i,
      /\b(?:pg_sleep|sleep|benchmark)\s{0,3}\(\s{0,3}\d/i,
      /;\s{0,5}(?:drop\s{1,5}table|delete\s{1,5}from|insert\s{1,5}into)\b/i,
    ],
  ],
  [
    "xss",
    [/<\s{0,3}script\b/i, /<[^>]{1,100}\bon(?:error|load|click|mouseover|focus)\s{0,3}=/i, /javascript:/i],
  ],
  ["path_traversal", [/(?:\.\.[/\\]){2}/, /\/etc\/(?:passwd|shadow)\b/i, /\bwin\.ini\b/i]],
];

const SCANNER_AGENT = /\b(?:sqlmap|nikto|nmap|masscan|dirbuster|gobuster|wpscan|nuclei)\b/i;
const LOGIN_PATH = /\/(?:[\w-]{0,30}login|signin|sign-in|auth)\b/i;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Turns "30/Dec/2026:18:05:12 +0600" into milliseconds, or null if it is not a date. */
export function parseLogTime(text: string): number | null {
  const m = /^(\d{2})\/(\w{3})\/(\d{4}):(\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/.exec(text);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]) + 1;
  if (month === 0) return null;
  const ms = Date.parse(`${m[3]}-${String(month).padStart(2, "0")}-${m[1]}T${m[4]}${m[5]}:${m[6]}`);
  return Number.isNaN(ms) ? null : ms;
}

/** Undoes URL encoding twice, because attackers often double-encode to hide. */
export function decodeRequest(text: string): string {
  let out = text;
  for (let i = 0; i < 2; i++) {
    out = out.replace(/(?:%[0-9a-f]{2})+/gi, (part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
  }
  return out.replace(/\+/g, " ").replace(/\/\*.{0,40}?\*\//g, " ");
}

function hasBurst(times: number[]): boolean {
  const sorted = [...times].sort((a, b) => a - b);
  for (let i = BRUTE_FORCE_ATTEMPTS - 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - BRUTE_FORCE_ATTEMPTS + 1] <= BRUTE_FORCE_WINDOW_MS) return true;
  }
  return false;
}

export function scanLog(input: string, orgName?: string | null): ScanResult {
  const text = input.slice(0, MAX_LOG_CHARS);
  const allLines = text.split(/\r?\n/);
  const lines = allLines.slice(0, MAX_LINES);
  const findings = new Map<string, Finding>();
  const failedLogins = new Map<string, { times: number[]; lines: number[]; request: string }>();
  let parsed = 0;
  let skipped = 0;

  const add = (ip: string, category: Category, lineNumbers: number[], evidence: string) => {
    const key = `${ip}|${category}`;
    const existing = findings.get(key);
    if (existing) {
      existing.count += lineNumbers.length;
      existing.lines.push(...lineNumbers);
      return;
    }
    const { severity, mitre } = CATEGORY_INFO[category];
    findings.set(key, {
      ip,
      category,
      severity,
      mitre,
      count: lineNumbers.length,
      lines: [...lineNumbers],
      evidence: redact(evidence, orgName),
    });
  };

  lines.forEach((line, index) => {
    if (!line.trim() || line.startsWith("#")) return;
    const m = LINE.exec(line);
    if (!m) {
      skipped++;
      return;
    }
    parsed++;
    const [, ip, time, method, rawRequest, status, agent = ""] = m;
    const request = rawRequest.slice(0, MAX_REQUEST).replace(/ HTTP\/[\d.]+$/, "");
    const decoded = decodeRequest(request);
    const lineNumber = index + 1;

    for (const [category, patterns] of REQUEST_PATTERNS) {
      if (patterns.some((p) => p.test(decoded))) add(ip, category, [lineNumber], `${method} ${decoded}`);
    }
    if (SCANNER_AGENT.test(agent)) add(ip, "scanner", [lineNumber], `User-Agent: ${agent}`);

    const at = parseLogTime(time);
    if (at !== null && method === "POST" && /^4(?:01|03|29)$/.test(status) && LOGIN_PATH.test(decoded)) {
      const entry = failedLogins.get(ip) ?? { times: [], lines: [], request: decoded };
      entry.times.push(at);
      entry.lines.push(lineNumber);
      failedLogins.set(ip, entry);
    }
  });

  for (const [ip, entry] of failedLogins) {
    if (hasBurst(entry.times)) {
      add(ip, "brute_force", entry.lines, `${entry.lines.length} failed logins: POST ${entry.request}`);
    }
  }

  const order: Severity[] = ["critical", "high", "medium", "low"];
  return {
    totalLines: allLines.length,
    parsedLines: parsed,
    skippedLines: skipped,
    truncated: input.length > MAX_LOG_CHARS || allLines.length > MAX_LINES,
    findings: [...findings.values()].sort(
      (a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || b.count - a.count,
    ),
  };
}
