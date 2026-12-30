export const ROLES = ["analyst", "member", "verifier", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  analyst: "SOC Analyst",
  member: "SME Member",
  verifier: "Threat Verifier",
  admin: "Alliance Admin",
};

export const SECTORS = ["Healthcare", "Education", "FinTech", "E-commerce"] as const;
export type Sector = (typeof SECTORS)[number];

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type Severity = (typeof SEVERITIES)[number];

export function maxSeverity(a: Severity, b: Severity): Severity {
  return SEVERITIES.indexOf(a) >= SEVERITIES.indexOf(b) ? a : b;
}

export const CATEGORIES = [
  "sql_injection",
  "xss",
  "path_traversal",
  "brute_force",
  "scanner",
  "phishing",
  "malware",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Attack names, default severity and the matching MITRE ATT&CK technique. */
export const CATEGORY_INFO: Record<Category, { label: string; mitre: string; severity: Severity }> = {
  sql_injection: { label: "SQL injection", mitre: "T1190", severity: "critical" },
  xss: { label: "Cross-site scripting", mitre: "T1059.007", severity: "high" },
  path_traversal: { label: "Path traversal", mitre: "T1190", severity: "high" },
  brute_force: { label: "Login brute force", mitre: "T1110", severity: "high" },
  scanner: { label: "Vulnerability scanner", mitre: "T1595.002", severity: "medium" },
  phishing: { label: "Phishing site", mitre: "T1566", severity: "high" },
  malware: { label: "Malicious file", mitre: "T1204.002", severity: "critical" },
};

export const INDICATOR_TYPES = ["ip", "domain", "sha256"] as const;
export type IndicatorType = (typeof INDICATOR_TYPES)[number];

export type Status = "pending" | "verified" | "rejected" | "expired";

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  org_id: number | null;
  org_name: string | null;
  sector: Sector | null;
}

/** An error whose message is safe to show to the person using the app. */
export class UserError extends Error {}
