import { Suspense } from "react";
import { RepositoryDetails } from "@/components/repositories/repository-details";

async function RepositoryRoute({ params }: { params: Promise<{ owner: string; repo: string }> }) {
  const { owner, repo } = await params;
  return <RepositoryDetails owner={owner} repo={repo} />;
}

function LoadingRepository() {
  return <main className="min-h-screen bg-[#0a0c10] px-5 py-8 text-sm text-slate-500">Loading repository…</main>;
}

export default function RepositoryPage({ params }: { params: Promise<{ owner: string; repo: string }> }) {
  return <Suspense fallback={<LoadingRepository />}><RepositoryRoute params={params} /></Suspense>;
}
