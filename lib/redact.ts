/**
 * Removes personal data and secrets from log evidence.
 * Runs in the browser before sharing and again on the server before saving.
 */
const RULES: [RegExp, string][] = [
  [/[a-z0-9._%+-]{1,64}(?:@|%40)[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}/gi, "[EMAIL]"],
  [/\b(bearer|basic)\s+[a-z0-9._~+/=-]{6,}/gi, "$1 [SECRET]"],
  [
    /\b(password|passwd|pwd|pass|token|secret|session|sessionid|sid|api_?key|auth|otp|pin)(=|:|%3d)\s?[^\s&"',;]+/gi,
    "$1$2[SECRET]",
  ],
  [/(?:\+?88)?01[3-9]\d{2}-?\d{6}\b/g, "[PHONE]"],
  [/\b\d(?:[ -]?\d){12,18}\b/g, "[NUMBER]"],
  [/\b\d{10}\b/g, "[NUMBER]"],
  [
    /\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})\b/g,
    "[INTERNAL-IP]",
  ],
];

export const MAX_EVIDENCE = 300;

export function redact(text: string, orgName?: string | null): string {
  // Cap first, so that the patterns only ever run on a short string.
  let out = text.slice(0, 2000).replace(/[\u0000-\u001f\u007f]+/g, " ");
  for (const [pattern, replacement] of RULES) out = out.replace(pattern, replacement);
  if (orgName && orgName.length >= 3) {
    const escaped = orgName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s_+-]*");
    out = out.replace(new RegExp(escaped, "gi"), "[ORG]");
  }
  return out.slice(0, MAX_EVIDENCE).trim();
}
