import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { GitHubIssueSchema } from "@/lib/github/issues";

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
    if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub to view issues." }, { status: 409 });
    if (!repository) return NextResponse.json({ error: "This public repository is not connected to your account." }, { status: 404 });

    const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=${state}&sort=updated&direction=desc&per_page=50&page=1`;
    const response = await githubRequest(path, decryptGitHubToken(connection.encryptedAccessToken));
    const parsed = GitHubIssueSchema.array().safeParse(await response.json());
    if (!parsed.success) return NextResponse.json({ error: "GitHub returned issue data in an unexpected format." }, { status: 502 });
    return NextResponse.json({ issues: parsed.data.filter((issue) => !issue.pull_request).map((issue) => ({
      number: issue.number,
      title: issue.title,
      body: issue.body?.slice(0, 1000) ?? null,
      state: issue.state,
      url: issue.html_url,
      author: issue.user?.login ?? "Unknown author",
      createdAt: issue.created_at,
      updatedAt: issue.updated_at,
      closedAt: issue.closed_at,
      comments: issue.comments,
      labels: issue.labels.map((label) => label.name),
    })) });
  } catch (error) {
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The repository service is unavailable. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
