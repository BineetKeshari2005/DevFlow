"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, GitBranch, LoaderCircle, Search, Star, GitFork, CircleAlert } from "lucide-react";

type Repository = {
  id: string;
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  defaultBranch: string;
  language: string | null;
  updatedAt: string;
  stars: number;
  forks: number;
};

export function RepositoryBrowser() {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [showConnect, setShowConnect] = useState(false);

  useEffect(() => {
    fetch("/api/repositories", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          setShowConnect(response.status === 401 || response.status === 409);
          setError(data.error || "Could not load repositories.");
          return;
        }
        setConnected(true);
        setShowConnect(false);
        setRepositories(data.repositories);
      })
      .catch(() => setError("Could not connect to the repository service."))
      .finally(() => setLoading(false));
  }, []);

  const filteredRepositories = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return repositories;
    return repositories.filter((repository) => `${repository.fullName} ${repository.description ?? ""} ${repository.language ?? ""}`.toLowerCase().includes(normalized));
  }, [query, repositories]);

  return (
    <section id="repositories" className="mb-8 rounded-2xl border border-white/[0.07] bg-[#101318]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
        <div><h2 className="text-sm font-semibold text-white">Your public repositories</h2><p className="mt-1 text-xs text-slate-500">Read-only access. Private repositories are excluded.</p></div>
        {connected && <label className="flex h-9 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 text-slate-500"><Search size={13} /><span className="sr-only">Search repositories</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search repositories" className="w-36 bg-transparent text-xs text-slate-200 outline-none placeholder:text-slate-600 sm:w-48" /></label>}
      </div>
      {loading ? <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" /> Loading repositories…</div> : error ? (
        <div className="flex flex-col items-center px-5 py-10 text-center"><div className="mb-3 grid size-10 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-amber-300"><CircleAlert size={17} /></div><p className="max-w-lg text-xs text-slate-400">{error}</p>{showConnect && <a href="/api/auth/github" className="mt-4 rounded-lg bg-violet-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-400">Connect GitHub</a>}</div>
      ) : filteredRepositories.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-10 text-center"><div className="mb-3 grid size-10 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-slate-500"><GitBranch size={17} /></div><p className="text-xs font-medium text-slate-300">{repositories.length ? "No matches" : "No public repositories found"}</p><p className="mt-1.5 max-w-sm text-[11px] leading-5 text-slate-600">{repositories.length ? "Try another search term." : "Public repositories you can access will appear here when available."}</p></div>
      ) : (
        <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">{filteredRepositories.map((repository) => {
          const [owner, name] = repository.fullName.split("/");
          return <article key={repository.id} className="rounded-xl border border-white/[0.06] bg-[#0d1015] p-4 transition hover:border-white/[0.12]">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-[11px] text-slate-500">{owner} /</p><h3 className="truncate text-sm font-semibold text-slate-200">{name}</h3></div><span className="rounded-full border border-emerald-300/10 bg-emerald-300/[0.05] px-2 py-1 text-[9px] text-emerald-200/75">Public</span></div>
            <p className="mt-3 line-clamp-2 min-h-9 text-[11px] leading-[18px] text-slate-500">{repository.description || "No description provided."}</p>
            <div className="mt-4 flex items-center gap-3 text-[10px] text-slate-600">{repository.language && <span className="text-slate-400">{repository.language}</span>}<span className="inline-flex items-center gap-1"><Star size={11} /> {repository.stars}</span><span className="inline-flex items-center gap-1"><GitFork size={11} /> {repository.forks}</span><span className="ml-auto">{repository.defaultBranch}</span></div>
            <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3"><Link href={`/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`} className="text-[10px] font-medium text-violet-200 hover:text-violet-100">Repository details</Link><a href={repository.url} target="_blank" rel="noreferrer" aria-label={`Open ${repository.fullName} on GitHub`} className="text-slate-600 hover:text-slate-300"><ArrowUpRight size={14} /></a></div>
          </article>;
        })}</div>
      )}
    </section>
  );
}
