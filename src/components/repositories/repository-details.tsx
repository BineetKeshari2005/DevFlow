"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, GitBranch, GitFork, LoaderCircle, Star } from "lucide-react";
import { PullRequestPanel } from "@/components/repositories/pull-request-panel";
import { IssueExplainerPanel } from "@/components/repositories/issue-explainer-panel";
import { CommitMessagePanel } from "@/components/repositories/commit-message-panel";

type Repository = {
  repositoryId: string;
  fullName: string;
  description: string | null;
  url: string;
  defaultBranch: string;
  language: string | null;
  visibility: string;
  updatedAt: string;
  stars: number;
  forks: number;
};

export function RepositoryDetails({ owner, repo }: { owner: string; repo: string }) {
  const [repository, setRepository] = useState<Repository | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load this repository.");
        setRepository(data.repository);
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load this repository."))
      .finally(() => setLoading(false));
  }, [owner, repo]);

  return (
    <main className="min-h-screen bg-[#0a0c10] px-5 py-8 text-slate-100 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-4xl">
        <Link href="/#repositories" className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-slate-200"><ArrowLeft size={14} /> Back to repositories</Link>
        {loading ? <div className="flex items-center gap-2 py-20 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" /> Loading repository…</div> : error ? <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#101318] p-6"><p className="text-sm text-slate-300">{error}</p><p className="mt-2 text-xs text-slate-600">This repository may have been deleted, become unavailable, or may not belong to your connected public repository list.</p></div> : repository && <>
          <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#101318] p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/10 bg-emerald-300/[0.05] px-2.5 py-1 text-[10px] text-emerald-200/75"><GitBranch size={12} /> Public repository</div><h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{repository.fullName}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">{repository.description || "No description provided."}</p></div><a href={repository.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] px-3 py-2 text-xs text-slate-300 hover:bg-white/[0.04]">Open on GitHub <ArrowUpRight size={13} /></a></div>
            <div className="mt-7 grid gap-3 border-t border-white/[0.06] pt-6 sm:grid-cols-4"><div><p className="text-[10px] uppercase tracking-wider text-slate-600">Visibility</p><p className="mt-1.5 text-xs font-medium text-slate-300">Public</p></div><div><p className="text-[10px] uppercase tracking-wider text-slate-600">Primary language</p><p className="mt-1.5 text-xs font-medium text-slate-300">{repository.language || "Not detected"}</p></div><div><p className="text-[10px] uppercase tracking-wider text-slate-600">Default branch</p><p className="mt-1.5 text-xs font-medium text-slate-300">{repository.defaultBranch}</p></div><div className="flex items-end gap-4 text-xs text-slate-400"><span className="inline-flex items-center gap-1.5"><Star size={13} /> {repository.stars}</span><span className="inline-flex items-center gap-1.5"><GitFork size={13} /> {repository.forks}</span></div></div>
          </div>
          <PullRequestPanel repositoryId={repository.repositoryId} owner={owner} repo={repo} />
          <IssueExplainerPanel repositoryId={repository.repositoryId} owner={owner} repo={repo} />
          <CommitMessagePanel repositoryId={repository.repositoryId} owner={owner} repo={repo} />
        </>}
      </div>
    </main>
  );
}
