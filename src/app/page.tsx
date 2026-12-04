import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Command,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  LayoutDashboard,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";

const tools = [
  {
    icon: GitPullRequest,
    title: "Pull request review",
    description: "Get a grounded review with file and line references.",
    status: "Phase 3",
    accent: "violet",
  },
  {
    icon: CircleHelp,
    title: "Issue explainer",
    description: "Turn an issue into a clear plan and test checklist.",
    status: "Phase 4",
    accent: "blue",
  },
  {
    icon: GitCommitHorizontal,
    title: "Commit message",
    description: "Start from a Git diff or choose a GitHub commit.",
    status: "Phase 5",
    accent: "green",
  },
  {
    icon: Activity,
    title: "Daily report",
    description: "Summarize the work recorded across your repositories.",
    status: "Phase 6",
    accent: "amber",
  },
];

const activity = [
  { icon: GitCommitHorizontal, title: "Commits reviewed", detail: "Your latest repository activity", value: "—", color: "text-blue-300" },
  { icon: GitPullRequest, title: "Open pull requests", detail: "Across selected repositories", value: "—", color: "text-violet-300" },
  { icon: TriangleAlert, title: "Open issues", detail: "Ready to be explored", value: "—", color: "text-amber-300" },
];

const accentClasses = {
  violet: "bg-violet-400/10 text-violet-300",
  blue: "bg-blue-400/10 text-blue-300",
  green: "bg-emerald-400/10 text-emerald-300",
  amber: "bg-amber-400/10 text-amber-300",
} as const;

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{children}</p>;
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0a0c10] text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col border-r border-white/[0.07] bg-[#0d1015] lg:flex">
        <div className="flex h-[72px] items-center gap-3 border-b border-white/[0.07] px-6">
          <div className="grid size-8 place-items-center rounded-[10px] bg-gradient-to-br from-violet-400 to-blue-500 shadow-lg shadow-violet-950/40"><GitBranch size={17} strokeWidth={2.5} /></div>
          <span className="text-[15px] font-semibold tracking-tight">devflow<span className="text-violet-300">.</span></span>
          <button aria-label="Switch workspace" className="ml-auto rounded-md p-1.5 text-slate-500 hover:bg-white/5 hover:text-white"><ChevronDown size={14} /></button>
        </div>
        <div className="px-3 pt-6">
          <SectionLabel>Workspace</SectionLabel>
          <nav aria-label="Main navigation" className="space-y-1">
            <a href="#overview" className="nav-active"><LayoutDashboard size={16} /> Overview</a>
            <a href="#repositories" className="nav-link"><GitBranch size={16} /> Repositories <span className="nav-count">0</span></a>
            <a href="#tools" className="nav-link"><Sparkles size={16} /> AI tools <span className="nav-count">4</span></a>
            <a href="#history" className="nav-link"><Clock3 size={16} /> Analysis history</a>
          </nav>
        </div>
        <div id="repositories" className="mt-8 px-3">
          <div className="flex items-center justify-between px-3"><SectionLabel>Repositories</SectionLabel><button aria-label="Add a repository" className="-mt-3 rounded p-1 text-slate-500 hover:bg-white/5 hover:text-white"><Plus size={14} /></button></div>
          <div className="mx-1 rounded-xl border border-dashed border-white/[0.1] px-3 py-4 text-center">
            <GitBranch className="mx-auto mb-2 text-slate-600" size={17} />
            <p className="text-xs font-medium text-slate-400">No repositories yet</p>
            <p className="mt-1 text-[11px] leading-4 text-slate-600">Public repository browsing arrives in Phase 2.</p>
          </div>
        </div>
        <div className="mt-auto border-t border-white/[0.07] p-3">
          <a href="#help" className="nav-link"><BookOpen size={16} /> Documentation</a>
          <a href="#settings" className="nav-link"><Settings2 size={16} /> Settings</a>
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/[0.035] p-3">
            <div className="grid size-8 place-items-center rounded-full border border-white/10 bg-slate-800 text-xs font-semibold text-slate-300">DF</div>
            <div className="min-w-0"><p className="truncate text-xs font-medium text-slate-300">Local workspace</p><p className="mt-0.5 text-[10px] text-slate-600">Not connected</p></div>
            <ChevronDown className="ml-auto text-slate-600" size={14} />
          </div>
        </div>
      </aside>

      <section id="overview" className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-[72px] items-center justify-between border-b border-white/[0.07] bg-[#0a0c10]/90 px-5 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-2 text-xs text-slate-500"><span>Workspace</span><span className="text-slate-700">/</span><span className="text-slate-200">Overview</span></div>
          <div className="flex items-center gap-3">
            <button className="hidden h-9 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 text-xs text-slate-500 sm:flex"><Search size={14} /> Search <span className="ml-5 flex items-center gap-0.5 rounded border border-white/10 px-1 py-0.5 font-mono text-[9px]"><Command size={9} /> K</span></button>
            <div className="flex items-center gap-2 rounded-full border border-amber-300/10 bg-amber-300/[0.05] px-3 py-1.5 text-[11px] font-medium text-amber-200/80"><span className="size-1.5 rounded-full bg-amber-300" /> Setup mode</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1280px] px-5 pb-12 pt-9 sm:px-8 lg:px-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div><p className="mb-2 text-xs font-medium text-slate-500">DEVFLOW WORKSPACE <span className="mx-1.5 text-slate-700">/</span> OVERVIEW</p><h1 className="text-[28px] font-semibold tracking-[-0.04em] text-white sm:text-[32px]">Your developer workspace</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">A clearer view of your code, reviews, and daily progress.</p></div>
            <span className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/[0.09] bg-white/[0.025] px-3.5 text-xs font-medium text-slate-400"><GitBranch size={14} className="text-violet-300" /> Public repositories <span className="rounded border border-white/[0.08] px-1.5 py-0.5 text-[9px] text-slate-500">Phase 2</span></span>
          </div>

          <div className="mb-6 grid gap-4 md:grid-cols-[1.65fr_1fr]">
            <section className="relative overflow-hidden rounded-2xl border border-violet-400/[0.14] bg-gradient-to-br from-[#18162a] via-[#11121c] to-[#101218] p-5 sm:p-6">
              <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-violet-500/[0.08] blur-3xl" />
              <div className="relative flex h-full flex-col justify-between gap-7">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2 rounded-full border border-violet-300/15 bg-violet-300/[0.07] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.11em] text-violet-200"><Sparkles size={12} /> DevFlow setup</div>
                  <span className="rounded-md border border-white/[0.07] px-2 py-1 text-[10px] text-slate-500">Phase 1 of 7</span>
                </div>
                <div className="max-w-lg"><h2 className="text-xl font-semibold tracking-tight text-white">Your workspace is ready to take shape.</h2><p className="mt-2 text-sm leading-6 text-slate-400">The dashboard foundation is in place. Connect public repositories in the next phase to bring your GitHub activity into view.</p></div>
                <div className="flex flex-wrap items-center gap-3"><a href="#repositories" className="inline-flex h-9 items-center gap-2 rounded-lg bg-white px-3.5 text-xs font-semibold text-[#17131e] transition hover:bg-violet-100">Explore workspace <ArrowRight size={14} /></a><span className="text-[11px] text-slate-600">GitHub connection unlocks in Phase 2</span></div>
              </div>
            </section>
            <section className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#101318] p-5 sm:p-6">
              <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-200">Connection status</h2><ShieldCheck size={17} className="text-slate-600" /></div>
              <div className="my-6 flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-slate-500"><GitBranch size={19} /></div><div><p className="text-sm font-medium text-slate-300">GitHub not connected</p><p className="mt-1 text-xs text-slate-600">Read-only public access planned</p></div></div>
              <div className="flex items-center gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-slate-500"><Check size={13} className="text-emerald-400" /> Private repository support can be enabled later</div>
            </section>
          </div>

          <div className="mb-8 grid gap-3 sm:grid-cols-3">
            {activity.map((item, index) => <div key={item.title} className="rounded-xl border border-white/[0.07] bg-[#101318] p-4"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-xs text-slate-400"><item.icon size={15} className={item.color} />{item.title}</div>{index === 0 ? <ArrowUpRight size={14} className="text-slate-700" /> : <ArrowDownRight size={14} className="text-slate-700" />}</div><div className="mt-4 flex items-end justify-between"><span className="text-[26px] font-semibold leading-none tracking-tight text-slate-300">{item.value}</span><span className="text-[10px] text-slate-600">{item.detail}</span></div></div>)}
          </div>

          <section id="tools" className="mb-8">
            <div className="mb-4 flex items-end justify-between"><div><h2 className="text-sm font-semibold text-white">Developer tools</h2><p className="mt-1 text-xs text-slate-500">Purpose-built helpers for your everyday workflow.</p></div><a href="#history" className="hidden items-center gap-1 text-xs text-slate-500 transition hover:text-slate-300 sm:flex">View history <ArrowRight size={13} /></a></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {tools.map((tool) => <article key={tool.title} className="group rounded-xl border border-white/[0.07] bg-[#101318] p-4 transition hover:border-white/[0.13] hover:bg-[#13161c]">
                <div className="mb-5 flex items-center justify-between"><div className={`grid size-9 place-items-center rounded-lg ${accentClasses[tool.accent as keyof typeof accentClasses]}`}><tool.icon size={17} /></div><span className="rounded-full border border-white/[0.07] px-2 py-1 text-[9px] font-medium text-slate-500">{tool.status}</span></div>
                <h3 className="text-[13px] font-semibold text-slate-200">{tool.title}</h3><p className="mt-1.5 min-h-[36px] text-[11px] leading-[18px] text-slate-500">{tool.description}</p>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[10px] text-slate-600"><span>Planned</span><ArrowRight size={13} className="transition group-hover:translate-x-0.5 group-hover:text-slate-300" /></div>
              </article>)}
            </div>
          </section>

          <section id="history" className="rounded-2xl border border-white/[0.07] bg-[#101318]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4"><div><h2 className="text-sm font-semibold text-white">Recent activity</h2><p className="mt-1 text-xs text-slate-500">Repository events and saved analyses will show up here.</p></div><button className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-2 text-[11px] text-slate-400 transition hover:bg-white/[0.04]"><Clock3 size={13} /> Last 7 days <ChevronDown size={13} /></button></div>
            <div className="flex flex-col items-center px-5 py-10 text-center"><div className="mb-3 grid size-10 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-slate-500"><Activity size={17} /></div><h3 className="text-xs font-medium text-slate-300">Nothing to show yet</h3><p className="mt-1.5 max-w-sm text-[11px] leading-5 text-slate-600">Connect a public repository in Phase 2 to see recent commits, pull requests, issues, and your saved AI analyses.</p></div>
          </section>
          <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-700"><span>DevFlow workspace · Phase 1 foundation</span><span>Read-only by design <span className="mx-1.5 text-slate-800">·</span> AI results will be clearly labeled</span></footer>
        </div>
      </section>
    </main>
  );
}
