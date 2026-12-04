"use client";

import { useEffect, useState } from "react";
import { ExternalLink, GitBranch, LoaderCircle, LogOut, ShieldCheck } from "lucide-react";

type Account = { name: string | null; avatar: string | null; github: { login: string | null; connected: boolean } | null };

export function GitHubConnectionPanel() {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("github");
    const resultMessages: Record<string, string> = {
      connected: "GitHub connected successfully.",
      denied: "GitHub authorization was cancelled.",
      invalid_state: "The sign-in request expired or could not be verified. Try again.",
      oauth_error: "GitHub could not complete authorization. Try again.",
      profile_error: "GitHub returned an unexpected profile response.",
      scope_error: "The requested read-only profile permission was not granted.",
      setup_error: "GitHub setup could not finish. Check the OAuth, database, and encryption settings.",
    };
    fetch("/api/me", { cache: "no-store" })
      .then(async (response) => {
        if (result && resultMessages[result]) setMessage(resultMessages[result]);
        if (response.ok) {
          const data = await response.json();
          setAccount({ name: data.user.name, avatar: data.user.avatar, github: data.github });
        } else if (response.status === 503) {
          setMessage("Set up PostgreSQL and DATABASE_URL to persist the GitHub connection.");
        }
      })
      .catch(() => setMessage("Could not check GitHub connection."))
      .finally(() => setLoading(false));
  }, []);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.reload();
  }

  return (
    <section className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101318] p-5 sm:p-6">
      <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-200">Connection status</h2><ShieldCheck size={17} className="text-slate-600" /></div>
      {loading ? <div className="my-8 flex items-center gap-2 text-xs text-slate-500"><LoaderCircle size={14} className="animate-spin" /> Checking connection…</div> : account ? (
        <div className="my-6 flex items-center gap-3">
          {account.avatar ? <div aria-hidden="true" className="size-11 rounded-xl border border-white/[0.08] bg-cover bg-center" style={{ backgroundImage: `url("${account.avatar}")` }} /> : <div className="grid size-11 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-500"><GitBranch size={19} /></div>}
          <div className="min-w-0"><p className="text-sm font-medium text-slate-200">{account.github?.connected ? `@${account.github.login || account.name || "GitHub account"}` : account.name || "Local account"}</p><p className="mt-1 text-xs text-emerald-300/80">{account.github?.connected ? "Connected · public repositories only" : "Signed in · local development"}</p></div>
          <button onClick={signOut} className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] px-2 py-1.5 text-[10px] text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"><LogOut size={12} /> Sign out</button>
        </div>
      ) : (
        <div className="my-6 flex flex-wrap items-center gap-3"><div className="grid size-11 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-500"><GitBranch size={19} /></div><div><p className="text-sm font-medium text-slate-300">GitHub not connected</p><p className="mt-1 text-xs text-slate-600">Read-only public access</p></div><a href="/api/auth/github" className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-violet-300/15 bg-violet-300/[0.07] px-2.5 py-2 text-[10px] font-semibold text-violet-200 hover:bg-violet-300/[0.12]">Connect <ExternalLink size={11} /></a><a href="/login" className="w-full text-right text-[10px] text-slate-600 hover:text-slate-300">Use local admin login</a></div>
      )}
      <div className="flex items-center gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-slate-500"><ShieldCheck size={13} className="text-emerald-400" />{message || "Private repository access is not requested."}</div>
    </section>
  );
}
