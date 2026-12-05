"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, FileCode2, GitPullRequest, LoaderCircle, RefreshCw, ShieldCheck, TriangleAlert } from "lucide-react";

type PullRequest = {
  number: number;
  title: string;
  body: string | null;
  state: "open" | "closed";
  draft: boolean;
  url: string;
  author: string;
  updatedAt: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  baseBranch: string;
  headBranch: string;
};

type Finding = {
  title: string;
  severity: "Critical" | "High" | "Medium" | "Low";
  category: string;
  basis: "evidence" | "potential";
  description: string;
  evidence: string;
  file: string | null;
  line: number | null;
  suggestion: string;
};

type Review = {
  analysisId: string;
  pullRequest: { number: number; title: string; url: string; state: "open" | "closed" };
  repositoryFullName: string;
  summary: string;
  findings: Finding[];
  notes: string[];
  coverage: {
    filesAvailable: number;
    totalFiles: number;
    moreFilesAvailable: boolean;
    diffTruncated: boolean;
    patchesUnavailable: number;
    diffCharacters: number;
    invalidFileReferences: number;
    invalidLineReferences: number;
    evidenceReclassified: number;
    notes: string[];
  };
};

const severityStyles: Record<Finding["severity"], string> = {
  Critical: "border-rose-300/20 bg-rose-300/[0.08] text-rose-200",
  High: "border-orange-300/20 bg-orange-300/[0.08] text-orange-200",
  Medium: "border-amber-300/20 bg-amber-300/[0.08] text-amber-200",
  Low: "border-sky-300/20 bg-sky-300/[0.08] text-sky-200",
};

export function PullRequestPanel({ repositoryId, owner, repo }: { repositoryId: string; owner: string; repo: string }) {
  const [state, setState] = useState<"open" | "closed">("open");
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [selected, setSelected] = useState<PullRequest | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [publicLink, setPublicLink] = useState("");

  async function loadPullRequests(nextState = state) {
    setLoading(true);
    setListError("");
    setPullRequests([]);
    setSelected(null);
    setReview(null);
    try {
      const response = await fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pull-requests?state=${nextState}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load pull requests.");
      setPullRequests(data.pullRequests);
    } catch (reason) {
      setListError(reason instanceof Error ? reason.message : "Could not load pull requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pull-requests?state=open`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load pull requests.");
        if (active) setPullRequests(data.pullRequests);
      })
      .catch((reason: unknown) => {
        if (active) setListError(reason instanceof Error ? reason.message : "Could not load pull requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [owner, repo]);

  async function analyze(pullRequest: PullRequest) {
    setSelected(pullRequest);
    setReview(null);
    setError("");
    setAnalyzing(true);
    try {
      const response = await fetch("/api/analysis/pull-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId, pullNumber: pullRequest.number }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not analyze this pull request.");
      setReview(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not analyze this pull request.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function analyzePublicLink() {
    setSelected(null);
    setReview(null);
    setError("");
    setAnalyzing(true);
    try {
      const response = await fetch("/api/analysis/pull-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: publicLink }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not analyze this public pull request.");
      setReview(data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not analyze this public pull request.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-white/[0.07] bg-[#101318]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <div><h2 className="text-sm font-semibold text-white">Pull request analyzer</h2><p className="mt-1 text-xs text-slate-500">Review changed files with evidence and validated line references.</p></div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-white/[0.08] p-0.5" role="group" aria-label="Pull request state">
            {(["open", "closed"] as const).map((item) => <button key={item} aria-pressed={state === item} onClick={() => { setState(item); void loadPullRequests(item); }} className={`rounded-md px-3 py-1.5 text-[10px] capitalize ${state === item ? "bg-violet-400/15 text-violet-200" : "text-slate-500 hover:text-slate-300"}`}>{item}</button>)}
          </div>
          <button onClick={() => void loadPullRequests()} aria-label="Refresh pull requests" className="grid size-8 place-items-center rounded-lg border border-white/[0.08] text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"><RefreshCw size={13} /></button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2 border-b border-white/[0.06] px-5 py-4">
        <label htmlFor="public-pull-request-link" className="min-w-0 flex-1 text-[10px] font-medium text-slate-400">Analyze a public pull request from any repository
          <input id="public-pull-request-link" type="url" value={publicLink} onChange={(event) => setPublicLink(event.target.value)} maxLength={500} placeholder="https://github.com/owner/repo/pull/123" className="mt-2 h-9 w-full rounded-lg border border-white/[0.08] bg-[#0b0e12] px-3 text-xs text-slate-300 outline-none placeholder:text-slate-600 focus:border-violet-300/25" />
        </label>
        <button onClick={() => void analyzePublicLink()} disabled={analyzing || !publicLink.trim()} className="h-9 rounded-lg border border-violet-300/15 bg-violet-300/[0.07] px-3 text-[10px] font-semibold text-violet-200 hover:bg-violet-300/[0.12] disabled:cursor-wait disabled:opacity-40">Analyze public link</button>
      </div>

      {loading ? <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" /> Loading {state} pull requests…</div> : listError ? <div className="px-5 py-9 text-center"><p className="text-xs text-amber-200/80">{listError}</p>{listError.includes("Connect GitHub") && <a href="/api/auth/github" className="mt-3 inline-flex rounded-lg bg-violet-500 px-3 py-2 text-[11px] font-semibold text-white">Connect GitHub</a>}</div> : pullRequests.length === 0 ? <div className="px-5 py-10 text-center"><GitPullRequest className="mx-auto mb-2 text-slate-600" size={18} /><p className="text-xs text-slate-400">No {state} pull requests found.</p></div> : (
        <div className="divide-y divide-white/[0.05]">
          {pullRequests.map((pullRequest) => <article key={pullRequest.number} className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 ${selected?.number === pullRequest.number ? "bg-violet-400/[0.025]" : ""}`}>
            <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><h3 className="truncate text-xs font-semibold text-slate-200">{pullRequest.title}</h3>{pullRequest.draft && <span className="rounded border border-white/[0.08] px-1.5 py-0.5 text-[9px] text-slate-500">Draft</span>}</div><p className="mt-1.5 text-[10px] text-slate-500">#{pullRequest.number} by {pullRequest.author} · {pullRequest.headBranch} → {pullRequest.baseBranch}</p><div className="mt-2 flex items-center gap-3 text-[10px] text-slate-600"><span className="inline-flex items-center gap-1"><FileCode2 size={11} /> {pullRequest.changedFiles} files</span><span className="text-emerald-300/70">+{pullRequest.additions}</span><span className="text-rose-300/70">−{pullRequest.deletions}</span><a href={pullRequest.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-slate-300">GitHub <ArrowUpRight size={10} /></a></div></div>
            <button onClick={() => void analyze(pullRequest)} disabled={analyzing} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-violet-300/15 bg-violet-300/[0.07] px-3 text-[10px] font-semibold text-violet-200 hover:bg-violet-300/[0.12] disabled:cursor-wait disabled:opacity-50">{analyzing && selected?.number === pullRequest.number ? <LoaderCircle size={12} className="animate-spin" /> : <ShieldCheck size={12} />} Analyze</button>
          </article>)}
        </div>
      )}

      {error && <div role="alert" className="mx-5 mb-5 rounded-lg border border-amber-300/10 bg-amber-300/[0.04] px-3 py-2.5 text-xs text-amber-100/80">{error}</div>}
      {analyzing && <div className="mx-5 mb-5 flex items-center gap-2 rounded-xl border border-violet-300/10 bg-violet-300/[0.04] p-4 text-xs text-violet-100/80"><LoaderCircle size={14} className="animate-spin" /> Gathering the PR description and changed-file patches, then preparing the evidence-based review…</div>}
      {review && <div className="border-t border-white/[0.06] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-violet-200"><ShieldCheck size={13} /> AI review · {review.repositoryFullName} · PR #{review.pullRequest.number}</div><p className="mt-2 text-xs font-medium text-slate-300">{review.pullRequest.title}</p><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{review.summary}</p></div><span className="rounded-full border border-white/[0.08] px-2 py-1 text-[9px] text-slate-500">Saved to analysis history</span></div>
        {(review.coverage.notes.length > 0 || review.notes.length > 0) && <div className="mt-4 rounded-lg border border-amber-300/10 bg-amber-300/[0.035] p-3"><p className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-200/90"><TriangleAlert size={12} /> Review coverage</p><ul className="mt-2 space-y-1 text-[10px] leading-4 text-slate-500">{review.coverage.notes.map((note, index) => <li key={`coverage-${index}`}>{note}</li>)}{review.notes.map((note, index) => <li key={`note-${index}`}>{note}</li>)}</ul><p className="mt-2 text-[9px] text-slate-600">Diff context: {review.coverage.diffCharacters.toLocaleString()} characters · {review.coverage.filesAvailable}/{review.coverage.totalFiles} files fetched</p></div>}
        {review.findings.length === 0 ? <p className="mt-5 rounded-lg border border-emerald-300/10 bg-emerald-300/[0.035] p-4 text-xs text-emerald-100/80">No validated findings were returned for the supplied diff. This AI-assisted review cannot guarantee that the PR is defect-free.</p> : <div className="mt-4 space-y-3">{review.findings.map((finding, index) => <article key={`${finding.title}-${index}`} className="rounded-xl border border-white/[0.07] bg-[#0d1015] p-4">
          <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-2 py-1 text-[9px] font-semibold ${severityStyles[finding.severity]}`}>{finding.severity}</span><span className="text-[9px] uppercase tracking-wider text-slate-600">{finding.category}</span><span className={`rounded-full px-2 py-1 text-[9px] ${finding.basis === "evidence" ? "bg-emerald-300/[0.06] text-emerald-200/80" : "bg-amber-300/[0.06] text-amber-200/80"}`}>{finding.basis === "evidence" ? "Evidence-backed" : "Potential concern"}</span><h3 className="basis-full text-xs font-semibold text-slate-200 sm:basis-auto">{finding.title}</h3></div>
          <p className="mt-3 text-xs leading-5 text-slate-400">{finding.description}</p>
          {(finding.file || finding.line) && <p className="mt-2 font-mono text-[10px] text-violet-200/75">{finding.file || "Changed file"}{finding.line ? `:${finding.line}` : ""}</p>}
          <div className="mt-3 border-l-2 border-white/[0.09] pl-3"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-600">Evidence / reasoning</p><p className="mt-1 text-[11px] leading-5 text-slate-400">{finding.evidence}</p></div>
          <div className="mt-3"><p className="text-[9px] font-semibold uppercase tracking-wider text-slate-600">Suggested improvement</p><p className="mt-1 text-[11px] leading-5 text-slate-400">{finding.suggestion}</p></div>
        </article>)}</div>}
      </div>}
    </section>
  );
}
