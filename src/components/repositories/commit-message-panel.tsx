"use client";

import { useState } from "react";
import { ArrowUpRight, Clipboard, FileDiff, GitCommitHorizontal, LoaderCircle, Sparkles } from "lucide-react";

type Commit = { sha: string; shortSha: string; message: string; author: string; date: string | null; url: string };

export function CommitMessagePanel({ repositoryId, owner, repo }: { repositoryId: string; owner: string; repo: string }) {
  const [mode, setMode] = useState<"diff" | "commit">("diff");
  const [diff, setDiff] = useState("");
  const [commits, setCommits] = useState<Commit[]>([]);
  const [commitSha, setCommitSha] = useState("");
  const [message, setMessage] = useState("");
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function loadCommits() {
    if (commits.length > 0 || loadingCommits) return;
    setLoadingCommits(true);
    try {
      const response = await fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load commits.");
      setCommits(data.commits);
      if (data.commits[0]) setCommitSha(data.commits[0].sha);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load commits."); }
    finally { setLoadingCommits(false); }
  }

  async function generate() {
    setError(""); setMessage(""); setCopied(false); setGenerating(true);
    try {
      const response = await fetch("/api/analysis/commit-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId, ...(mode === "diff" ? { diff } : { commitSha }) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not generate a commit message.");
      setMessage(data.message.message);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not generate a commit message."); }
    finally { setGenerating(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(message); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setError("Clipboard access is unavailable. Select and copy the message manually."); }
  }

  const canGenerate = mode === "diff" ? diff.trim().length > 0 && diff.length <= 50_000 : Boolean(commitSha);

  return (
    <section className="mt-5 rounded-2xl border border-white/[0.07] bg-[#101318]">
      <div className="border-b border-white/[0.06] px-5 py-4"><h2 className="text-sm font-semibold text-white">Commit message generator</h2><p className="mt-1 text-xs text-slate-500">Create an editable Conventional Commit message from a diff or GitHub commit.</p></div>
      <div className="p-5">
        <div className="mb-4 flex gap-2" role="group" aria-label="Commit message input source">
          <button onClick={() => { setMode("diff"); setError(""); }} aria-pressed={mode === "diff"} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] ${mode === "diff" ? "border-violet-300/20 bg-violet-300/[0.08] text-violet-200" : "border-white/[0.08] text-slate-500"}`}><FileDiff size={12} /> Paste diff</button>
          <button onClick={() => { setMode("commit"); setError(""); void loadCommits(); }} aria-pressed={mode === "commit"} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[10px] ${mode === "commit" ? "border-violet-300/20 bg-violet-300/[0.08] text-violet-200" : "border-white/[0.08] text-slate-500"}`}><GitCommitHorizontal size={12} /> Select GitHub commit</button>
        </div>
        {mode === "diff" ? <div><label htmlFor="commit-diff" className="mb-2 block text-[10px] font-medium text-slate-400">Git diff <span className="text-slate-600">(up to 50,000 characters)</span></label><textarea id="commit-diff" value={diff} onChange={(event) => setDiff(event.target.value)} maxLength={50_000} rows={8} placeholder={'Paste git diff output here…\ndiff --git a/src/example.ts b/src/example.ts'} className="w-full resize-y rounded-xl border border-white/[0.08] bg-[#0b0e12] p-3 font-mono text-[10px] leading-5 text-slate-300 outline-none placeholder:text-slate-700 focus:border-violet-300/25" /><p className="mt-1 text-right text-[9px] text-slate-600">{diff.length.toLocaleString()} / 50,000</p></div> : <div><label htmlFor="commit-select" className="mb-2 block text-[10px] font-medium text-slate-400">Recent repository commit</label>{loadingCommits ? <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] p-4 text-xs text-slate-500"><LoaderCircle size={13} className="animate-spin" /> Loading recent commits…</div> : commits.length ? <div className="flex items-center gap-2"><select id="commit-select" value={commitSha} onChange={(event) => setCommitSha(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#0b0e12] p-3 text-xs text-slate-300 outline-none focus:border-violet-300/25">{commits.map((commit) => <option key={commit.sha} value={commit.sha}>{commit.shortSha} · {commit.message} · {commit.author}</option>)}</select><a href={commits.find((commit) => commit.sha === commitSha)?.url} target="_blank" rel="noreferrer" aria-label="Open selected commit on GitHub" className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] text-slate-500 hover:text-slate-200"><ArrowUpRight size={14} /></a></div> : <p className="rounded-xl border border-white/[0.08] p-4 text-xs text-slate-500">No commits available. Connect GitHub or paste a diff instead.</p>}</div>}
        <button onClick={() => void generate()} disabled={generating || !canGenerate} className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-violet-500 px-4 text-[10px] font-semibold text-white hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40">{generating ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />} Generate message</button>
        {error && <div role="alert" className="mt-4 rounded-lg border border-amber-300/10 bg-amber-300/[0.04] px-3 py-2.5 text-xs text-amber-100/80">{error}</div>}
        {generating && <p className="mt-4 text-xs text-violet-200/70">Reviewing the supplied changes…</p>}
        {message && <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#0b0e12] p-4"><div className="mb-2 flex items-center justify-between"><label htmlFor="generated-commit-message" className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">Generated message · editable</label><button onClick={() => void copy()} className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] px-2.5 py-1.5 text-[9px] text-slate-400 hover:text-white"><Clipboard size={11} /> {copied ? "Copied" : "Copy"}</button></div><textarea id="generated-commit-message" value={message} onChange={(event) => setMessage(event.target.value)} rows={Math.min(6, Math.max(2, message.split("\n").length + 1))} className="w-full resize-y bg-transparent font-mono text-xs leading-5 text-emerald-100 outline-none" /><p className="mt-2 text-[9px] text-slate-600">DevFlow only generates text. It does not create commits or push changes.</p></div>}
      </div>
    </section>
  );
}
