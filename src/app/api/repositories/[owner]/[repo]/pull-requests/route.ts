import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { PullRequestSchema } from "@/lib/github/pull-requests";

export async function GET(request: NextRequest, { params }: { params: Promise<{ owner: string; repo: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });
  const { owner, repo } = await params;
  if (!/^[\w.-]{1,100}$/.test(owner) || !/^[\w.-]{1,100}$/.test(repo)) return NextResponse.json({ error: "Invalid repository name." }, { status: 400 });

  const state = request.nextUrl.searchParams.get("state") ?? "open";
  if (!(["open", "closed", "all"] as const).includes(state as "open" | "closed" | "all")) return NextResponse.json({ error: "State must be open, closed, or all." }, { status: 400 });

  try {
    const [connection, repository] = await Promise.all([
      db.gitHubConnection.findUnique({ where: { userId } }),
      db.repository.findFirst({ where: { userId, fullName: `${owner}/${repo}`, visibility: "public" }, select: { id: true } }),
    ]);
    if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub to view pull requests." }, { status: 409 });
    if (!repository) return NextResponse.json({ error: "This public repository is not connected to your account." }, { status: 404 });

    const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=${state}&sort=updated&direction=desc&per_page=50&page=1`;
    const response = await githubRequest(path, decryptGitHubToken(connection.encryptedAccessToken));
    const parsed = PullRequestSchema.array().safeParse(await response.json());
    if (!parsed.success) return NextResponse.json({ error: "GitHub returned pull request data in an unexpected format." }, { status: 502 });
    return NextResponse.json({ pullRequests: parsed.data.map((pullRequest) => ({
      number: pullRequest.number,
      title: pullRequest.title,
      body: pullRequest.body?.slice(0, 1000) ?? null,
      state: pullRequest.state,
      draft: pullRequest.draft,
      url: pullRequest.html_url,
      author: pullRequest.user.login,
      createdAt: pullRequest.created_at,
      updatedAt: pullRequest.updated_at,
      mergedAt: pullRequest.merged_at,
      additions: pullRequest.additions,
      deletions: pullRequest.deletions,
      changedFiles: pullRequest.changed_files,
      baseBranch: pullRequest.base.ref,
      headBranch: pullRequest.head.ref,
    })) });
  } catch (error) {
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The repository service is unavailable. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
