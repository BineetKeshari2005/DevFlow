"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, Clipboard, LoaderCircle, Sparkles, TriangleAlert } from "lucide-react";

type GitHubActivity = { id: string; kind: "commit" | "pull_request" | "issue" | "other"; action: string; repository: string; occurredAt: string; title: string; url: string | null };
type Report = { progressSummary: string; completedWork: string[]; pullRequestActivity: string[]; issueActivity: string[]; otherActivity: string[]; pendingWork: string[] };
type Result = { period: { from: string; to: string }; coverage: { publicEventsOnly: boolean; maximumEventsChecked: number; reachedEventLimit: boolean; activityCount: number }; activities: GitHubActivity[]; report: Report };

function utcDate(date: Date) { return date.toISOString().slice(0, 10); }
function shiftUtcDate(value: string, offset: number) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

export function DailyReportPanel() {
  const [today, setToday] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const current = utcDate(new Date());
    const timer = window.setTimeout(() => { setToday(current); setFrom(current); setTo(current); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function generate() {
    setLoading(true); setError(""); setCopied(false); setResult(null);
    try {
      const response = await fetch("/api/analysis/daily-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate the report.");
      setResult(data);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not generate the report."); }
    finally { setLoading(false); }
  }

  const reportText = result ? [result.report.progressSummary, "", "Completed work", ...result.report.completedWork.map((item) => `• ${item}`), "", "Pull request activity", ...result.report.pullRequestActivity.map((item) => `• ${item}`), "", "Issue activity", ...result.report.issueActivity.map((item) => `• ${item}`), "", "Other activity", ...result.report.otherActivity.map((item) => `• ${item}`), "", "Pending work", ...result.report.pendingWork.map((item) => `• ${item}`)].join("\n") : "";

  async function copyReport() {
    try { await navigator.clipboard.writeText(reportText); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError("Clipboard access is unavailable. Select and copy the report manually."); }
  }

  return (
    <section className="mb-8 rounded-2xl border border-white/[0.07] bg-[#101318]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4"><div><h2 className="text-sm font-semibold text-white">Daily developer report</h2><p className="mt-1 text-xs text-slate-500">Summarize recent GitHub activity for a day or a range of up to 7 days.</p></div><span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-[9px] text-slate-500"><Activity size={11} /> Public GitHub activity</span></div>
      <div className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div><label htmlFor="report-from" className="mb-1.5 block text-[10px] text-slate-500">From (UTC)</label><input id="report-from" type="date" value={from} max={today} min={today ? shiftUtcDate(today, -89) : undefined} onChange={(event) => setFrom(event.target.value)} className="h-9 rounded-lg border border-white/[0.08] bg-[#0b0e12] px-3 text-xs text-slate-300 outline-none focus:border-violet-300/25" /></div>
          <div><label htmlFor="report-to" className="mb-1.5 block text-[10px] text-slate-500">To (UTC)</label><input id="report-to" type="date" value={to} max={today} min={today ? shiftUtcDate(today, -89) : undefined} onChange={(event) => setTo(event.target.value)} className="h-9 rounded-lg border border-white/[0.08] bg-[#0b0e12] px-3 text-xs text-slate-300 outline-none focus:border-violet-300/25" /></div>
          <button onClick={() => void generate()} disabled={loading || !from || !to} className="inline-flex h-9 items-center gap-2 rounded-lg bg-violet-500 px-4 text-[10px] font-semibold text-white hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40">{loading ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />} Generate report</button>
        </div>
        <p className="mt-2 text-[9px] text-slate-600">GitHub activity events are available for up to 90 days and may be delayed. Private repository activity is excluded.</p>
        {error && <div role="alert" className="mt-4 rounded-lg border border-amber-300/10 bg-amber-300/[0.04] px-3 py-2.5 text-xs text-amber-100/80">{error}</div>}
        {loading && <div className="mt-5 flex items-center gap-2 text-xs text-violet-200/70"><LoaderCircle size={13} className="animate-spin" /> Fetching GitHub events and preparing the report…</div>}
        {result && <div className="mt-5 space-y-4">
          <article className="rounded-xl border border-violet-300/[0.1] bg-violet-300/[0.025] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="mb-2 flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-violet-200"><Sparkles size={12} /> AI-generated summary</div><p className="text-xs leading-5 text-slate-300">{result.report.progressSummary}</p></div><button onClick={() => void copyReport()} className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/[0.08] px-2.5 py-1.5 text-[9px] text-slate-400 hover:text-white"><Clipboard size={11} /> {copied ? "Copied" : "Copy report"}</button></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">{([['Completed work', result.report.completedWork], ['Pull requests', result.report.pullRequestActivity], ['Issues', result.report.issueActivity], ['Other activity', result.report.otherActivity], ['Pending work', result.report.pendingWork]] as const).map(([title, items]) => <div key={title}><h3 className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">{title}</h3>{items.length ? <ul className="mt-2 space-y-1.5 text-[10px] leading-4 text-slate-400">{items.map((item, index) => <li key={`${title}-${index}`}>• {item}</li>)}</ul> : <p className="mt-1.5 text-[10px] text-slate-600">No matching activity in the retrieved events.</p>}</div>)}</div>
          </article>
          <div className="rounded-xl border border-white/[0.06] bg-[#0b0e12] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Retrieved GitHub activity · {result.coverage.activityCount} events</h3><span className="text-[9px] text-slate-600">{result.period.from}{result.period.from !== result.period.to ? ` – ${result.period.to}` : ""}</span></div>
            {!result.activities.length ? <p className="mt-3 text-[10px] text-slate-500">No matching events were present in the retrieved public GitHub activity for this period.</p> : <ul className="mt-3 max-h-80 divide-y divide-white/[0.05] overflow-y-auto">{result.activities.map((activity) => <li key={activity.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><div className="min-w-0"><p className="truncate text-[10px] text-slate-300"><span className="capitalize text-violet-200/75">{activity.action}</span> · {activity.title}</p><p className="mt-1 text-[9px] text-slate-600">{activity.repository} · {new Date(activity.occurredAt).toLocaleString()}</p></div>{activity.url && <a href={activity.url} target="_blank" rel="noreferrer" aria-label="Open activity on GitHub" className="text-slate-600 hover:text-slate-300"><ArrowUpRight size={12} /></a>}</li>)}</ul>}
          </div>
          {(result.coverage.reachedEventLimit || result.coverage.activityCount === 0) && <div className="flex items-start gap-2 rounded-lg border border-amber-300/10 bg-amber-300/[0.035] p-3 text-[10px] leading-4 text-amber-100/70"><TriangleAlert size={12} className="mt-0.5 shrink-0" />{result.coverage.reachedEventLimit ? "GitHub's 300-event retrieval limit was reached; this report may omit activity from the selected period." : "This report reflects only events returned by GitHub's public activity feed; it does not establish that no work occurred."}</div>}
          <p className="text-[9px] text-slate-600">Retrieved activity is factual source data. The summary is an AI interpretation of those events, and the report is saved to your analysis history.</p>
        </div>}
      </div>
    </section>
  );
}
