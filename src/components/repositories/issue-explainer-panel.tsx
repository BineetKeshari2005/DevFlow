"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CircleHelp, ClipboardList, FlaskConical, LoaderCircle, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";

type Issue = {
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  url: string;
  author: string;
  updatedAt: string;
  comments: number;
  labels: string[];
};

type Explanation = {
  simpleExplanation: string;
  requiredWork: string;
  rootCauseHypothesis: string | null;
  implementationPlan: string[];
  technicalConsiderations: string[];
  suggestedTests: string[];
  edgeCases: string[];
};

type Analysis = {
  analysisId: string;
  repositoryFullName: string;
  issue: Issue;
  explanation: Explanation;
};

function ExplanationList({ title, items }: { title: string; items: string[] }) {
  return <section><h4 className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{title}</h4>{items.length ? <ul className="mt-2 space-y-2">{items.map((item, index) => <li key={`${title}-${index}`} className="flex gap-2 text-[11px] leading-5 text-slate-400"><span className="mt-1.5 size-1 shrink-0 rounded-full bg-violet-300/70" />{item}</li>)}</ul> : <p className="mt-2 text-[11px] text-slate-600">No items returned.</p>}</section>;
}

export function IssueExplainerPanel({ repositoryId, owner, repo }: { repositoryId: string; owner: string; repo: string }) {
  const [state, setState] = useState<"open" | "closed">("open");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [selected, setSelected] = useState<Issue | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [explaining, setExplaining] = useState(false);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [publicLink, setPublicLink] = useState("");

  async function loadIssues(nextState = state) {
    setLoading(true);
    setListError("");
    setIssues([]);
    setSelected(null);
    setAnalysis(null);
    try {
      const response = await fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=${nextState}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load issues.");
      setIssues(data.issues);
    } catch (reason) {
      setListError(reason instanceof Error ? reason.message : "Could not load issues.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=open`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load issues.");
        if (active) setIssues(data.issues);
      })
      .catch((reason: unknown) => {
        if (active) setListError(reason instanceof Error ? reason.message : "Could not load issues.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [owner, repo]);

  async function explain(issue: Issue) {
    setSelected(issue);
    setAnalysis(null);
    setError("");
    setExplaining(true);
    try {
      const response = await fetch("/api/analysis/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId, issueNumber: issue.number }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not explain this issue.");
      setAnalysis(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not explain this issue.");
    } finally {
      setExplaining(false);
    }
  }

  async function explainPublicLink() {
    setSelected(null);
    setAnalysis(null);
    setError("");
    setExplaining(true);
    try {
      const response = await fetch("/api/analysis/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: publicLink }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not explain this public GitHub issue.");
      setAnalysis(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not explain this public GitHub issue.");
    } finally {
      setExplaining(false);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-white/[0.07] bg-[#101318]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <div><h2 className="text-sm font-semibold text-white">Issue explainer</h2><p className="mt-1 text-xs text-slate-500">Turn an issue into an implementation plan and test checklist.</p></div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] p-0.5" role="group" aria-label="Issue state">
            {(["open", "closed"] as const).map((item) => <button key={item} aria-pressed={state === item} onClick={() => { setState(item); void loadIssues(item); }} className={`rounded-md px-3 py-1.5 text-[10px] capitalize ${state === item ? "bg-violet-400/15 text-violet-200" : "text-slate-500 hover:text-slate-300"}`}>{item}</button>)}
          </div>
          <button onClick={() => void loadIssues()} aria-label="Refresh issues" className="grid size-8 place-items-center rounded-lg border border-white/[0.08] text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"><RefreshCw size={13} /></button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 border-b border-white/[0.06] px-5 py-4">
        <label htmlFor="public-issue-link" className="min-w-0 flex-1 text-[10px] font-medium text-slate-400">Explain a public issue from any repository
          <input id="public-issue-link" type="url" value={publicLink} onChange={(event) => setPublicLink(event.target.value)} maxLength={500} placeholder="https://github.com/owner/repo/issues/123" className="mt-2 h-9 w-full rounded-lg border border-white/[0.08] bg-[#0b0e12] px-3 text-xs text-slate-300 outline-none placeholder:text-slate-600 focus:border-violet-300/25" />
        </label>
        <button onClick={() => void explainPublicLink()} disabled={explaining || !publicLink.trim()} className="h-9 rounded-lg border border-violet-300/15 bg-violet-300/[0.07] px-3 text-[10px] font-semibold text-violet-200 hover:bg-violet-300/[0.12] disabled:cursor-wait disabled:opacity-40">Explain public link</button>
      </div>

      {loading ? <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" /> Loading {state} issues…</div> : listError ? <div className="px-5 py-9 text-center"><p className="text-xs text-amber-200/80">{listError}</p>{listError.includes("Connect GitHub") && <a href="/api/auth/github" className="mt-3 inline-flex rounded-lg bg-violet-500 px-3 py-2 text-[11px] font-semibold text-white">Connect GitHub</a>}</div> : issues.length === 0 ? <div className="px-5 py-10 text-center"><CircleHelp className="mx-auto mb-2 text-slate-600" size={18} /><p className="text-xs text-slate-400">No {state} issues found.</p></div> : (
        <div className="divide-y divide-white/[0.05]">
          {issues.map((issue) => <article key={issue.number} className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 ${selected?.number === issue.number ? "bg-violet-400/[0.025]" : ""}`}>
            <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="truncate text-xs font-semibold text-slate-200">{issue.title}</h3>{issue.labels.slice(0, 2).map((label) => <span key={label} className="hidden rounded border border-white/[0.08] px-1.5 py-0.5 text-[9px] text-slate-500 sm:inline">{label}</span>)}</div><p className="mt-1.5 text-[10px] text-slate-500">#{issue.number} by {issue.author} · {issue.comments} comments</p><div className="mt-2 flex items-center gap-3 text-[10px] text-slate-600"><span className="capitalize">{issue.state}</span><span>{new Date(issue.updatedAt).toLocaleDateString()}</span><a href={issue.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-300">GitHub <ArrowUpRight size={10} /></a></div></div>
            <button onClick={() => void explain(issue)} disabled={explaining} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-300/15 bg-violet-300/[0.07] px-3 text-[10px] font-semibold text-violet-200 hover:bg-violet-300/[0.12] disabled:cursor-wait disabled:opacity-50">{explaining && selected?.number === issue.number ? <LoaderCircle size={12} className="animate-spin" /> : <Sparkles size={12} />} Explain issue</button>
          </article>)}
        </div>
      )}

      {error && <div role="alert" className="mx-5 mb-5 rounded-lg border border-amber-300/10 bg-amber-300/[0.04] px-3 py-2.5 text-xs text-amber-100/80">{error}</div>}
      {explaining && <div className="mx-5 mb-5 flex items-center gap-2 rounded-xl border border-violet-300/10 bg-violet-300/[0.04] p-4 text-xs text-violet-100/80"><LoaderCircle size={14} className="animate-spin" /> Reading the issue details and preparing an implementation guide…</div>}
      {analysis && <div className="border-t border-white/[0.06] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-violet-200"><Sparkles size={13} /> AI explanation · {analysis.repositoryFullName} · Issue #{analysis.issue.number}</div><h3 className="mt-2 text-sm font-semibold text-slate-200">{analysis.explanation.simpleExplanation}</h3></div><span className="rounded-full border border-white/[0.08] px-2 py-1 text-[9px] text-slate-500">Saved to analysis history</span></div>
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#0d1015] p-4"><div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-wider text-slate-500"><CircleHelp size={12} /> From GitHub</div><p className="mt-2 text-[11px] leading-5 text-slate-400">{analysis.issue.body || "No issue description was provided."}</p><div className="mt-3 flex flex-wrap gap-1.5">{analysis.issue.labels.map((label) => <span key={label} className="rounded border border-white/[0.08] px-2 py-1 text-[9px] text-slate-500">{label}</span>)}</div></div>
        <div className="mt-4 rounded-xl border border-violet-300/[0.08] bg-violet-300/[0.025] p-4"><div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-wider text-violet-200"><ClipboardList size={12} /> What needs to be done</div><p className="mt-2 text-[11px] leading-5 text-slate-300">{analysis.explanation.requiredWork}</p></div>
        <div className="mt-4 rounded-xl border border-amber-300/10 bg-amber-300/[0.025] p-4"><div className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-wider text-amber-200/80"><TriangleAlert size={12} /> Possible root cause · hypothesis</div><p className="mt-2 text-[11px] leading-5 text-slate-400">{analysis.explanation.rootCauseHypothesis || "The issue text does not provide enough information for a useful root-cause hypothesis."}</p></div>
        <div className="mt-5 grid gap-5 md:grid-cols-2"><ExplanationList title="Implementation plan" items={analysis.explanation.implementationPlan} /><ExplanationList title="Technical considerations" items={analysis.explanation.technicalConsiderations} /><ExplanationList title="Suggested tests" items={analysis.explanation.suggestedTests} /><ExplanationList title="Edge cases" items={analysis.explanation.edgeCases} /></div>
        <div className="mt-4 flex items-center gap-2 text-[9px] text-slate-600"><FlaskConical size={12} /> The plan is AI-generated from the issue text; verify assumptions against the repository before implementation.</div>
      </div>}
    </section>
  );
}
