import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { GitHubCommitSummarySchema } from "@/lib/github/commits";

export async function GET(request: NextRequest, { params }: { params: Promise<{ owner: string; repo: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });
  const { owner, repo } = await params;
  if (!/^[\w.-]{1,100}$/.test(owner) || !/^[\w.-]{1,100}$/.test(repo)) return NextResponse.json({ error: "Invalid repository name." }, { status: 400 });
  try {
    const [connection, repository] = await Promise.all([
      db.gitHubConnection.findUnique({ where: { userId } }),
      db.repository.findFirst({ where: { userId, fullName: `${owner}/${repo}`, visibility: "public" }, select: { id: true } }),
    ]);
    if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub to view commits." }, { status: 409 });
    if (!repository) return NextResponse.json({ error: "This public repository is not connected to your account." }, { status: 404 });
    const response = await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=30&page=1`, decryptGitHubToken(connection.encryptedAccessToken));
    const parsed = GitHubCommitSummarySchema.array().safeParse(await response.json());
    if (!parsed.success) return NextResponse.json({ error: "GitHub returned commit data in an unexpected format." }, { status: 502 });
    return NextResponse.json({ commits: parsed.data.map((item) => ({
      sha: item.sha,
      shortSha: item.sha.slice(0, 7),
      message: item.commit.message.split("\n", 1)[0].slice(0, 200),
      author: item.author?.login ?? item.commit.author?.name ?? "Unknown author",
      date: item.commit.author?.date,
      url: item.html_url,
    })) });
  } catch (error) {
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The repository service is unavailable. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
