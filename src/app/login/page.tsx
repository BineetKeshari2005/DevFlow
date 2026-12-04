"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, GitBranch, LoaderCircle, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not sign in.");
      router.replace("/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#0a0c10] px-5 py-10 text-slate-100">
      <section className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#101318] p-6 sm:p-8">
        <Link href="/" className="inline-flex items-center gap-2 text-xs text-slate-500 hover:text-slate-200"><ArrowLeft size={14} /> Back to DevFlow</Link>
        <div className="mt-8 flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-violet-400 to-blue-500"><GitBranch size={18} /></div><div><h1 className="text-lg font-semibold text-white">Local admin sign-in</h1><p className="mt-0.5 text-xs text-slate-500">For development on this computer only</p></div></div>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <div><label htmlFor="name" className="mb-1.5 block text-xs font-medium text-slate-300">Name</label><input id="name" autoComplete="username" required value={name} onChange={(event) => setName(event.target.value)} className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#0b0d12] px-3 text-sm text-white outline-none focus:border-violet-400/50" /></div>
          <div><label htmlFor="password" className="mb-1.5 block text-xs font-medium text-slate-300">Password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#0b0d12] px-3 text-sm text-white outline-none focus:border-violet-400/50" /></div>
          {error && <p role="alert" className="rounded-lg border border-rose-300/10 bg-rose-300/[0.05] px-3 py-2 text-xs text-rose-200">{error}</p>}
          <button disabled={loading} className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-violet-500 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:cursor-wait disabled:opacity-60">{loading && <LoaderCircle size={14} className="animate-spin" />} Sign in locally</button>
        </form>
        <p className="mt-5 flex items-center gap-2 border-t border-white/[0.06] pt-4 text-[10px] leading-4 text-slate-600"><ShieldCheck size={13} className="shrink-0 text-amber-300/70" />This login is disabled in production and only accepts requests from localhost.</p>
      </section>
    </main>
  );
}
