/** Public demo logins for the judges. These accounts only ever hold made-up data. */
import type { Role } from "./types.ts";

export interface DemoAccount {
  role: Role;
  name: string;
  email: string;
  password: string;
  org: string | null;
  can: string;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: "analyst", name: "Demo Analyst", email: "analyst@demo.example", password: "Analyst-Demo-2026", org: "Demo Hospital A", can: "Scan logs, share threats and download rules" },
  { role: "member", name: "Demo SME Owner", email: "member@demo.example", password: "Member-Demo-2026", org: "Demo Online Shop", can: "See alerts, follow Bangla advice and download rules" },
  { role: "verifier", name: "Demo Verifier", email: "verifier@demo.example", password: "Verifier-Demo-2026", org: null, can: "Approve or reject reported threats" },
  { role: "admin", name: "Demo Admin", email: "admin@demo.example", password: "Admin-Demo-2026", org: null, can: "Manage partners, the allowlist and the audit log" },
];
