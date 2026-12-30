"use client";

import { FileUp, ScanSearch, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { shareFindingsAction, type FormState } from "@/app/actions";
import { MAX_LOG_CHARS, scanLog, type Finding, type ScanResult } from "@/lib/scanner";
import { CATEGORY_INFO } from "@/lib/types";
import { FormResult } from "./action-form";
import { SeverityTag } from "./ui";

const SAMPLES = [
  { file: "web-attack.log", label: "Web attack" },
  { file: "login-attack.log", label: "Login attack" },
  { file: "normal-traffic.log", label: "Normal traffic" },
];

const keyOf = (f: Finding) => `${f.ip}|${f.category}`;

export function Scanner({ orgName }: { orgName: string }) {
  const [log, setLog] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [state, setState] = useState<FormState>({});
  const [sharing, startSharing] = useTransition();

  function scan(text: string) {
    const next = scanLog(text, orgName);
    setLog(text);
    setResult(next);
    setSelected(new Set(next.findings.map(keyOf)));
    setState({});
  }

  async function loadSample(file: string) {
    try {
      const response = await fetch(`/samples/${file}`);
      if (!response.ok) throw new Error(String(response.status));
      scan(await response.text());
    } catch {
      setState({ error: "The sample could not be loaded. Please try again." });
    }
  }

  async function loadFile(file: File | undefined) {
    if (file) scan(await file.slice(0, MAX_LOG_CHARS + 1).text());
  }

  function toggle(key: string) {
    const next = new Set(selected);
    if (!next.delete(key)) next.add(key);
    setSelected(next);
  }

  function share() {
    const byIp = new Map<string, Finding>();
    // One address can have several findings; share the most serious one (the list is sorted).
    for (const f of result?.findings ?? []) if (selected.has(keyOf(f)) && !byIp.has(f.ip)) byIp.set(f.ip, f);
    const items = [...byIp.values()].map((f) => ({ type: "ip", value: f.ip, category: f.category, severity: f.severity, evidence: f.evidence }));
    startSharing(async () => setState(await shareFindingsAction(items)));
  }

  return (
    <>
      <section className="card">
        <div className="row">
          <span>Try a made-up sample:</span>
          {SAMPLES.map((s) => (
            <button key={s.file} type="button" className="button small" onClick={() => loadSample(s.file)}>{s.label}</button>
          ))}
        </div>
        <label className="field">
          Server access log
          <textarea rows={9} className="mono" value={log} onChange={(e) => setLog(e.target.value)} placeholder="Paste lines from your Nginx or Apache access.log" spellCheck={false} />
        </label>
        <div className="row">
          <button type="button" className="button primary" disabled={!log.trim()} onClick={() => scan(log)}><ScanSearch size={16} aria-hidden /> Scan log</button>
          <label className="button file-button">
            <FileUp size={16} aria-hidden /> Open a file
            <input type="file" accept=".log,.txt,text/plain" onChange={(e) => loadFile(e.target.files?.[0])} />
          </label>
          <span className="muted">The log is scanned in this browser and is never uploaded.</span>
        </div>
      </section>

      {result && (
        <section className="card" aria-live="polite">
          <h2>{result.findings.length ? `${result.findings.length} attack pattern${result.findings.length > 1 ? "s" : ""} found` : "No known attack patterns found"}</h2>
          <p className="muted">
            {result.parsedLines} lines read{result.skippedLines > 0 && `, ${result.skippedLines} skipped because the format was not recognized`}
            {result.truncated && ". The log was too long, so only the first part was scanned"}.
          </p>
          <ul className="findings">
            {result.findings.map((f) => (
              <li key={keyOf(f)}>
                <label>
                  <input type="checkbox" checked={selected.has(keyOf(f))} onChange={() => toggle(keyOf(f))} />
                  <span>
                    <b className="mono">{f.ip}</b> <SeverityTag value={f.severity} /> {CATEGORY_INFO[f.category].label}
                    <span className="muted"> · {f.count} line{f.count > 1 ? "s" : ""} · MITRE {f.mitre}</span>
                    <code className="evidence">{f.evidence}</code>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {result.findings.length > 0 && (
            <>
              <p>Partners will see the address, the attack type and the cleaned text above. They will not see your organization&apos;s name.</p>
              <button type="button" className="button primary" disabled={sharing || selected.size === 0} onClick={share}>
                <Send size={16} aria-hidden /> {sharing ? "Sharing…" : "Share anonymously"}
              </button>
            </>
          )}
        </section>
      )}
      <FormResult state={state} />
    </>
  );
}
