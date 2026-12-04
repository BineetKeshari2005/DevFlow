import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest, GitHubRepositorySchema } from "@/lib/github/client";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ owner: string; repo: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });
  const { owner, repo } = await params;
  if (!/^[\w.-]{1,100}$/.test(owner) || !/^[\w.-]{1,100}$/.test(repo)) return NextResponse.json({ error: "Invalid repository name." }, { status: 400 });

  try {
    const [connection, ownedRepository] = await Promise.all([
      db.gitHubConnection.findUnique({ where: { userId } }),
      db.repository.findFirst({ where: { userId, fullName: `${owner}/${repo}`, visibility: "public" } }),
    ]);
    if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub to continue." }, { status: 409 });
    if (!ownedRepository) return NextResponse.json({ error: "This repository is not in your connected public repository list." }, { status: 404 });

    const response = await githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, decryptGitHubToken(connection.encryptedAccessToken));
    const parsed = GitHubRepositorySchema.safeParse(await response.json());
    if (!parsed.success || parsed.data.private) return NextResponse.json({ error: "GitHub returned invalid or unavailable repository data." }, { status: 502 });
    const repository = parsed.data;
    await db.repository.update({
      where: { id: ownedRepository.id },
      data: { name: repository.name, fullName: repository.full_name, description: repository.description, defaultBranch: repository.default_branch, language: repository.language, githubUpdatedAt: new Date(repository.updated_at) },
    });

    return NextResponse.json({ repository: {
      repositoryId: ownedRepository.id,
      id: String(repository.id),
      name: repository.name,
      fullName: repository.full_name,
      description: repository.description,
      url: repository.html_url,
      defaultBranch: repository.default_branch,
      language: repository.language,
      visibility: "public",
      updatedAt: repository.updated_at,
      stars: repository.stargazers_count,
      forks: repository.forks_count,
    } });
  } catch (error) {
    return githubErrorResponse(error);
  }
}
