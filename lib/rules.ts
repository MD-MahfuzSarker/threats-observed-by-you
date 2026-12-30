/** Turns verified indicators into ready-to-use blocklists. */
import { normalizeIndicator } from "./indicators.ts";
import type { IndicatorType } from "./types.ts";

export const RULE_FORMATS = ["nginx", "iptables", "ufw", "cloudflare", "hosts", "json"] as const;
export type RuleFormat = (typeof RULE_FORMATS)[number];

export const FORMAT_INFO: Record<RuleFormat, { label: string; file: string; uses: string; help: string }> = {
  nginx: { label: "Nginx", file: "toy.conf", uses: "IP addresses", help: "Save in /etc/nginx/conf.d/, run nginx -t, then reload Nginx." },
  iptables: { label: "iptables", file: "toy-iptables.sh", uses: "IP addresses", help: "Read it first, then run with sudo sh. Running it again replaces the old list." },
  ufw: { label: "UFW", file: "toy-ufw.sh", uses: "IP addresses", help: "For Ubuntu servers. Read it first, then run with sudo sh." },
  cloudflare: { label: "Cloudflare", file: "toy-cloudflare.txt", uses: "IP addresses", help: "Paste into a custom WAF rule and choose Block." },
  hosts: { label: "Hosts / DNS", file: "toy-hosts.txt", uses: "Domains", help: "Add to a hosts file, Pi-hole or another DNS filter." },
  json: { label: "JSON", file: "toy.json", uses: "Everything", help: "For your own scripts and tools." },
};

export interface RuleItem {
  type: IndicatorType;
  value: string;
  category: string;
  expires_at: string;
}

export function generateRules(format: RuleFormat, items: RuleItem[], generatedAt: Date): string {
  // Validate again: nothing except a clean IP, domain or hash may reach a config file.
  const safe = items.filter((item) => {
    try {
      return normalizeIndicator(item.type, item.value) === item.value;
    } catch {
      return false;
    }
  });
  const ips = safe.filter((i) => i.type === "ip").map((i) => i.value);
  const v4 = ips.filter((ip) => !ip.includes(":"));
  const v6 = ips.filter((ip) => ip.includes(":"));
  const domains = safe.filter((i) => i.type === "domain").map((i) => i.value);
  const stamp = `TOY blocklist, generated ${generatedAt.toISOString()}`;

  switch (format) {
    case "nginx":
      return [`# ${stamp}`, ...ips.map((ip) => `deny ${ip};`), ""].join("\n");
    case "iptables": {
      const table = (cmd: string, list: string[]) => [
        `${cmd} -N TOYBLOCK 2>/dev/null || ${cmd} -F TOYBLOCK`,
        ...list.map((ip) => `${cmd} -A TOYBLOCK -s ${ip} -j DROP`),
        `${cmd} -C INPUT -j TOYBLOCK 2>/dev/null || ${cmd} -I INPUT -j TOYBLOCK`,
      ];
      return ["#!/bin/sh", `# ${stamp}`, "set -e", ...table("iptables", v4), ...table("ip6tables", v6), ""].join("\n");
    }
    case "ufw":
      return ["#!/bin/sh", `# ${stamp}`, "set -e", ...v4.map((ip) => `ufw insert 1 deny from ${ip}`), ...v6.map((ip) => `ufw prepend deny from ${ip}`), ""].join("\n");
    case "cloudflare":
      return ips.length ? `(ip.src in {${ips.join(" ")}})\n` : "";
    case "hosts":
      return [`# ${stamp}`, ...domains.map((d) => `0.0.0.0 ${d}`), ""].join("\n");
    case "json":
      return `${JSON.stringify({ generated_at: generatedAt.toISOString(), count: safe.length, indicators: safe }, null, 2)}\n`;
  }
}
