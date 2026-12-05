"use client";

import { useEffect, useState } from "react";
import { Activity, ChevronDown, Clock3, LoaderCircle } from "lucide-react";

type AnalysisType = "PULL_REQUEST" | "ISSUE" | "COMMIT_MESSAGE" | "DAILY_REPORT";
type HistoryRow = { id: string; type: AnalysisType; reference: string | null; title: string; createdAt: string; repository: string | null };
type RepositoryOption = { id: string; fullName: string };
type Detail = { id: string; type: AnalysisType; externalReference: string | null; inputMetadata: unknown; result: unknown; createdAt: string; repository: { fullName: string } | null };

const typeLabels: Record<AnalysisType, string> = { PULL_REQUEST: "Pull request review", ISSUE: "Issue explanation", COMMIT_MESSAGE: "Commit message", DAILY_REPORT: "Daily report" };

function ValueView({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (value === null || value === undefined) return <span className="text-slate-600">Not provided</span>;
  if (typeof value === "string") return <p className="whitespace-pre-wrap break-words text-[11px] leading-5 text-slate-300">{value}</p>;
  if (typeof value === "number" || typeof value === "boolean") return <span className="text-[11px] text-slate-300">{String(value)}</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-[10px] text-slate-600">None</span>;
    const shown = value.slice(0, 30);
    return <div className="mt-1 space-y-2">{shown.map((item, index) => <div key={index} className="rounded-lg border border-white/[0.05] bg-black/10 p-2.5"><ValueView value={item} depth={depth + 1} /></div>)}{value.length > shown.length && <p className="text-[9px] text-slate-600">{value.length - shown.length} additional items omitted</p>}</div>;
  }
  if (typeof value === "object") {
    if (depth > 5) return <span className="text-[9px] text-slate-600">Nested data omitted</span>;
    const entries = Object.entries(value as Record<string, unknown>);
    return <div className="space-y-3">{entries.map(([key, item]) => <div key={key}><h4 className="mb-1 text-[9px] font-semibold uppercase tracking-wider text-slate-500">{key.replace(/([A-Z])/g, " $1").replaceAll("_", " ")}</h4><ValueView value={item} depth={depth + 1} /></div>)}</div>;
  }
  return null;
}

function repositoryNameFromMetadata(metadata: unknown) {
  if (typeof metadata !== "object" || metadata === null || !("repositoryFullName" in metadata)) return null;
  return typeof metadata.repositoryFullName === "string" ? metadata.repositoryFullName : null;
}

export function AnalysisHistoryPanel() {
  const [type, setType] = useState("ALL");
  const [repositoryId, setRepositoryId] = useState("");
  const [analyses, setAnalyses] = useState<HistoryRow[]>([]);
  const [repositories, setRepositories] = useState<RepositoryOption[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams();
    if (type !== "ALL") query.set("type", type);
    if (repositoryId) query.set("repositoryId", repositoryId);
    fetch(`/api/analysis?${query.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load analysis history.");
        if (active) { setAnalyses(data.analyses); setRepositories(data.repositories); setHasMore(data.hasMore); setError(""); }
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load analysis history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, repositoryId]);

  async function openAnalysis(id: string) {
    setSelected(null); setDetailError(""); setLoadingDetail(true);
    try {
      const response = await fetch(`/api/analysis/${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load this analysis.");
      setSelected(data.analysis);
    } catch (reason) { setDetailError(reason instanceof Error ? reason.message : "Could not load this analysis."); }
    finally { setLoadingDetail(false); }
  }

  return (
    <section id="history" className="rounded-2xl border border-white/[0.07] bg-[#101318]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4"><div><h2 className="text-sm font-semibold text-white">Analysis history</h2><p className="mt-1 text-xs text-slate-500">Only your saved analyses are shown. Select an item to revisit its result.</p></div><div className="flex flex-wrap gap-2"><label className="sr-only" htmlFor="history-type">Filter by analysis type</label><div className="relative"><select id="history-type" value={type} onChange={(event) => { setLoading(true); setSelected(null); setType(event.target.value); }} className="h-8 appearance-none rounded-lg border border-white/[0.08] bg-[#0b0e12] pl-3 pr-8 text-[10px] text-slate-300 outline-none"><option value="ALL">All analysis types</option>{Object.entries(typeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-2.5 text-slate-500" /></div><label className="sr-only" htmlFor="history-repository">Filter by repository</label><div className="relative"><select id="history-repository" value={repositoryId} onChange={(event) => { setLoading(true); setSelected(null); setRepositoryId(event.target.value); }} className="h-8 max-w-48 appearance-none rounded-lg border border-white/[0.08] bg-[#0b0e12] pl-3 pr-8 text-[10px] text-slate-300 outline-none"><option value="">All repositories</option>{repositories.map((repository) => <option key={repository.id} value={repository.id}>{repository.fullName}</option>)}</select><ChevronDown size={12} className="pointer-events-none absolute right-2.5 top-2.5 text-slate-500" /></div></div></div>
      {error ? <div role="alert" className="p-6 text-center text-xs text-amber-100/80">{error}</div> : loading ? <div className="flex items-center justify-center gap-2 p-10 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" /> Loading your history…</div> : analyses.length === 0 ? <div className="flex flex-col items-center px-5 py-10 text-center"><div className="mb-3 grid size-10 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-slate-500"><Activity size={17} /></div><h3 className="text-xs font-medium text-slate-300">No saved analyses yet</h3><p className="mt-1.5 max-w-sm text-[11px] leading-5 text-slate-600">Pull request reviews, issue explanations, commit messages, and daily reports will appear here.</p></div> : <div className="grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"><div className="divide-y divide-white/[0.05] lg:border-r lg:border-white/[0.06]">{analyses.map((item) => <button key={item.id} onClick={() => void openAnalysis(item.id)} className={`block w-full px-5 py-4 text-left transition hover:bg-white/[0.025] ${selected?.id === item.id ? "bg-violet-300/[0.04]" : ""}`}><div className="flex items-center justify-between gap-3"><span className="rounded-full border border-violet-300/10 px-2 py-1 text-[9px] text-violet-200/80">{typeLabels[item.type]}</span><span className="text-[9px] text-slate-600">{new Date(item.createdAt).toLocaleString()}</span></div><h3 className="mt-2 truncate text-xs font-medium text-slate-200">{item.title}</h3><p className="mt-1 text-[10px] text-slate-500">{item.repository ?? "No repository"}{item.reference ? ` · ${item.type === "COMMIT_MESSAGE" ? item.reference.slice(0, 7) : `#${item.reference}`}` : ""}</p></button>)}{hasMore && <p className="px-5 py-3 text-[9px] text-slate-600">Showing the 100 most recent results. Use filters to narrow the list.</p>}</div><div className="min-h-72 p-5">{loadingDetail ? <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" /> Loading analysis…</div> : detailError ? <p role="alert" className="text-xs text-amber-100/80">{detailError}</p> : selected ? <div><div className="mb-4 border-b border-white/[0.06] pb-4"><div className="flex items-center gap-2 text-[9px] uppercase tracking-wider text-violet-200/80"><Clock3 size={12} /> {typeLabels[selected.type]}</div><h3 className="mt-2 text-sm font-semibold text-white">{selected.repository?.fullName ?? repositoryNameFromMetadata(selected.inputMetadata) ?? "Saved analysis"}</h3><p className="mt-1 text-[10px] text-slate-500">{new Date(selected.createdAt).toLocaleString()}</p></div><div className="space-y-5"><div><h4 className="mb-2 text-[9px] font-semibold uppercase tracking-wider text-slate-500">Result</h4><ValueView value={selected.result} /></div><details className="rounded-lg border border-white/[0.06] p-3"><summary className="cursor-pointer text-[9px] font-semibold uppercase tracking-wider text-slate-500">Source metadata</summary><div className="mt-3"><ValueView value={selected.inputMetadata} /></div></details></div></div> : <div className="flex h-full min-h-60 flex-col items-center justify-center text-center"><Clock3 size={18} className="mb-2 text-slate-600" /><p className="text-xs text-slate-400">Select an analysis</p><p className="mt-1 text-[10px] text-slate-600">Saved results open here.</p></div>}</div></div>}
    </section>
  );
}
