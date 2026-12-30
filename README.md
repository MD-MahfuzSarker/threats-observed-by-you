# TOY: Threats Observed by You

TOY (Threats Observed by You) lets organizations in Bangladesh share cyber threats anonymously and get ready-made firewall rules.

- **Team:** #404 Brain not found $
- **Event:** SEU CS Spark 2026 Hackathon, Round 1
- **Domain:** C, SDG 17 (Partnerships for the Goals), **UN target 17.17**
- **Users:** hospitals, universities, FinTech companies and small businesses
- **Live app:** https://threats-observed-by-you.vercel.app
- **Demo video:** _add your link_

## The problem

An organization that is attacked may stay quiet to protect its name. Others then do not learn about the same attacker in time.

## How it works

1. **Scan:** an analyst opens a server log. It is scanned in the browser and never uploaded.
2. **Share:** personal data is removed, and partners do not see who reported the threat.
3. **Verify:** a verifier approves or rejects it. Nothing is blocked without approval.
4. **Block:** partners download rules for Nginx, iptables, UFW, Cloudflare or DNS, or fetch them through the API.

It also has advice in Bangla, a confidence score, an audit log that shows tampering, and four themes.

## Demo logins

The sign-in page has a one-click button for each role. The passwords are public on purpose and only open made-up data.

| Role | Email | Password |
|---|---|---|
| SOC Analyst | analyst@demo.example | Analyst-Demo-2026 |
| SME Member | member@demo.example | Member-Demo-2026 |
| Threat Verifier | verifier@demo.example | Verifier-Demo-2026 |
| Alliance Admin | admin@demo.example | Admin-Demo-2026 |

## Run it on your computer

You need Node.js 22.18 or newer. No database setup is needed: a local one is created in `.data/`.

```
npm ci
npm run dev
```

Open http://localhost:3000. To start again with fresh data, stop the app and delete the `.data` folder.

## Tests

```
npm test
npm run typecheck
```

The tests cover the scanner, redaction, rule files, permissions, the full report-to-blocklist flow and the audit log. They use the synthetic logs in `public/samples`, which `node scripts/make-samples.ts` creates.

## Deploy on Vercel

1. Push this folder to GitHub and import the repository at https://vercel.com/new. Keep the default settings.
2. In the Vercel project, open **Storage**, create a **Neon** Postgres database and connect it to the project. This sets `DATABASE_URL`.
3. Open **Deployments** and choose **Redeploy**. The build creates the tables and demo data.
4. Open `/api/health` on your site. It should show `{"status":"ok"}`.

## Code map

| Path | What it does |
|---|---|
| `lib/scanner.ts` | Finds attack patterns in logs |
| `lib/redact.ts` | Removes personal data |
| `lib/indicators.ts` | Checks addresses and protects important services |
| `lib/rules.ts` | Writes the firewall rule files |
| `lib/service.ts` | All actions, with permission checks |
| `lib/audit.ts` | Hash-chained audit log |
| `lib/db.ts` | Postgres on Vercel, PGlite on your computer |
| `app/` | Pages, form actions and API |
| `tests/` | Automated tests |

## Simulated data

Every starting organization, threat, log and chart is made up. IP addresses come from documentation ranges (RFC 5737) and domains end in `.example`. The sample logs contain attack text for testing the scanner. The app never runs that text.

## Third-party and AI disclosure

- **Generative AI:** Claude Code (Anthropic) wrote the application code, tests, sample data, Bangla advice text and documentation. AI chat tools also helped to develop the idea.
- **Team:**
  - Digonto Roy Topu is responsible for the problem research, testing the scanner and sharing steps, and the video's opening and problem section.
  - MD Mahfuz Sarker Mahi is responsible for GitHub, the Vercel deployment and database, testing the verifier and admin steps, and the video's live demo.
  - Jihad Hasan is responsible for testing the firewall rules, Bangla advice and mobile view, reviewing the docs, and the video's impact section and editing.
- **Libraries:** Next.js, React, node-postgres (pg), PGlite, Zod, Lucide icons, TypeScript, Vitest. Exact versions are in `package-lock.json`.
- **Hosting services:** Vercel runs the app and Neon hosts the Postgres database. GitHub stores the source code.
- **Font:** Hind Siliguri (Google Fonts). **Reference:** MITRE ATT&CK technique numbers.

## Known limitations

- The scanner uses fixed patterns, so it can miss new attacks or flag a harmless request.
- It reads only the Nginx and Apache combined log format, up to 10,000 lines at a time.
- Redaction uses patterns and can miss something. Read the text before you share it.
- Reporters are anonymous to partners, but administrators can see who reported what.
- No real organization is connected, and the app does not change any firewall by itself.
