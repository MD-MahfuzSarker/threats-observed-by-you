/** Checks indicators strictly: a bad value here could end up in someone's firewall. */
import { BlockList, isIP } from "node:net";
import { UserError, type IndicatorType } from "./types.ts";

// Two lists, because Node also matches IPv4 addresses against "::ffff:0:0/96" rules.
const reservedV4 = new BlockList();
const reservedV6 = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["224.0.0.0", 3],
] as const)
  reservedV4.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 96],
  ["::ffff:0:0", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const)
  reservedV6.addSubnet(net, bits, "ipv6");

/** Services that must never be blocked. Domains also cover their subdomains. */
const PROTECTED = [
  "1.1.1.1", "1.0.0.1", "8.8.8.8", "8.8.4.4", "9.9.9.9",
  "google.com", "facebook.com", "microsoft.com", "cloudflare.com", "github.com",
  "vercel.app", "bkash.com", "nagad.com.bd", "gov.bd",
];

/** Shared endings such as .com.bd: blocking one would block thousands of sites. */
const SHARED_SUFFIXES = new Set(["com.bd", "org.bd", "net.bd", "edu.bd", "ac.bd", "info.bd", "co.uk", "co.in"]);

const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

export function normalizeIndicator(type: IndicatorType, raw: string): string {
  // Analysts often write "example[.]com" so that nobody clicks it by accident.
  const value = raw.trim().toLowerCase().replaceAll("[.]", ".");
  if (type === "sha256") {
    if (!/^[0-9a-f]{64}$/.test(value)) throw new UserError("A SHA-256 hash must be 64 hexadecimal characters.");
    return value;
  }
  if (type === "ip") {
    const family = value.includes("%") ? 0 : isIP(value);
    if (family === 0) throw new UserError(`"${raw.slice(0, 60)}" is not a valid IP address.`);
    if (family === 4 ? reservedV4.check(value, "ipv4") : reservedV6.check(value, "ipv6")) {
      throw new UserError(`${value} is a private or reserved address, so it cannot be shared.`);
    }
    return family === 4 ? value : new URL(`http://[${value}]/`).hostname.slice(1, -1);
  }
  if (!DOMAIN.test(value)) {
    throw new UserError(`"${raw.slice(0, 60)}" is not a valid domain. Leave out http:// and any path.`);
  }
  if (SHARED_SUFFIXES.has(value)) throw new UserError(`${value} is shared by many websites, so it cannot be blocked.`);
  return value;
}

/** True when the value, or a parent domain of it, is on the built-in or admin allowlist. */
export function isAllowlisted(value: string, extra: string[] = []): boolean {
  return [...PROTECTED, ...extra].some((entry) => value === entry || value.endsWith(`.${entry}`));
}
