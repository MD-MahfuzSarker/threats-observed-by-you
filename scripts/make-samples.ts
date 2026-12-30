/** Writes the synthetic sample logs in public/samples. Run: node scripts/make-samples.ts */
import { writeFileSync } from "node:fs";

const HEADER = "# SYNTHETIC SAMPLE for testing TOY. Made-up traffic, documentation IPs only (RFC 5737).";
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/140.0";

function line(ip: string, second: number, request: string, status = 200, agent = BROWSER) {
  const time = new Date(Date.UTC(2026, 11, 30, 12, 0, second)).toISOString().slice(11, 19);
  return `${ip} - - [30/Dec/2026:${time} +0600] "${request} HTTP/1.1" ${status} 512 "-" "${agent}"`;
}

const normal = (start: number) =>
  ["GET /", "GET /doctors", "GET /search?q=union+of+students", "GET /style.css", "POST /login", "GET /contact"].map((r, i) =>
    line("198.51.100.200", start + i * 7, r),
  );

const files: Record<string, string[]> = {
  "web-attack.log": [
    ...normal(0),
    line("203.0.113.55", 60, "GET /search?q=1%27%20OR%20%271%27=%271&email=patient1@demo.example"),
    line("203.0.113.55", 62, "GET /item?id=1%20UNION%20SELECT%20name,phone%20FROM%20users&phone=01700000000", 500),
    line("203.0.113.55", 65, "GET /item?id=1%2520UNION%2520SELECT%25201", 500),
    line("198.51.100.61", 80, "GET /review?text=%3Cscript%3Ealert(1)%3C/script%3E"),
    line("192.0.2.88", 95, "GET /download?file=../../../../etc/passwd&token=abc123demo", 403),
    ...normal(120),
  ],
  "login-attack.log": [
    ...normal(0),
    ...Array.from({ length: 14 }, (_, i) => line("198.51.100.142", 50 + i * 4, "POST /login", 401)),
    line("198.51.100.201", 130, "POST /login", 401),
    line("198.51.100.201", 150, "POST /login", 200),
    line("192.0.2.71", 160, "GET /wp-admin/", 404, "Nikto/2.5.0"),
    line("192.0.2.71", 161, "GET /backup.zip", 404, "Nikto/2.5.0"),
  ],
  "normal-traffic.log": [...normal(0), ...normal(60), ...normal(120)],
};

for (const [name, lines] of Object.entries(files)) {
  writeFileSync(new URL(`../public/samples/${name}`, import.meta.url), [HEADER, ...lines, ""].join("\n"));
}
