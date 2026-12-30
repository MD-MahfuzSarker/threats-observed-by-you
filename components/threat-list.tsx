import Link from "next/link";
import type { Threat } from "@/lib/service";
import { CategoryName, SeverityTag, StatusTag } from "./ui";

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });

export function ThreatList({ threats, empty }: { threats: Threat[]; empty: string }) {
  if (threats.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="threats">
      {threats.map((t) => (
        <li key={t.id}>
          <Link href={`/threats/${t.id}`}>
            <span>
              <span className="value mono">{t.value}</span>
              <br />
              <span className="muted">
                <CategoryName value={t.category} /> · {t.partners} partner{t.partners === 1 ? "" : "s"} · last seen {date.format(t.last_seen)}
              </span>
            </span>
            <span className="tags"><span className="muted">{t.confidence}/100</span><SeverityTag value={t.severity} /><StatusTag value={t.status} /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
