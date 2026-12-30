import { CATEGORY_INFO, type Category, type Severity, type Status } from "@/lib/types";

const STATUS_LABEL: Record<Status, string> = { pending: "Waiting for review", verified: "Verified", rejected: "Rejected", expired: "Expired" };

export function SeverityTag({ value }: { value: Severity }) {
  return <span className={`tag sev-${value}`}>{value}</span>;
}

export function StatusTag({ value }: { value: Status }) {
  return <span className={`tag st-${value}`}>{STATUS_LABEL[value]}</span>;
}

export function CategoryName({ value }: { value: Category }) {
  return <>{CATEGORY_INFO[value].label}</>;
}

export function Bars({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card">
      <h2>{title}</h2>
      {rows.length === 0 && <p className="muted">No reports in the last 7 days.</p>}
      <dl className="bars">
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd><span className="bar" style={{ width: `${(r.value / max) * 100}%` }} /><b>{r.value}</b></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
