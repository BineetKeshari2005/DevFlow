import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest, GitHubRepositorySchema } from "@/lib/github/client";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });

  try {
    const connection = await db.gitHubConnection.findUnique({ where: { userId } });
    if (!connection || connection.status !== "CONNECTED" || !connection.encryptedAccessToken) {
      return NextResponse.json({ error: "Connect GitHub to load your public repositories." }, { status: 409 });
    }

    const accessToken = decryptGitHubToken(connection.encryptedAccessToken);
    const repositories = [];
    for (let page = 1; page <= 5; page += 1) {
      const response = await githubRequest(`/user/repos?visibility=public&affiliation=owner%2Ccollaborator%2Corganization_member&sort=updated&per_page=100&page=${page}`, accessToken);
      const parsed = GitHubRepositorySchema.array().safeParse(await response.json());
      if (!parsed.success) return NextResponse.json({ error: "GitHub returned repository data in an unexpected format." }, { status: 502 });
      const publicPage = parsed.data.filter((repository) => !repository.private);
      repositories.push(...publicPage);
      if (parsed.data.length < 100) break;
    }

    const visibleRepositories = repositories.map((repository) => ({
      githubRepoId: String(repository.id),
      name: repository.name,
      fullName: repository.full_name,
      description: repository.description,
      defaultBranch: repository.default_branch,
      language: repository.language,
      visibility: "public",
      githubUpdatedAt: new Date(repository.updated_at),
    }));

    await Promise.all(visibleRepositories.map((repository) => db.repository.upsert({
      where: { userId_githubRepoId: { userId, githubRepoId: repository.githubRepoId } },
      create: { userId, ...repository },
      update: repository,
    })));

    return NextResponse.json({ repositories: repositories.map((repository) => ({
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
    })) });
  } catch (error) {
    return githubErrorResponse(error);
  }
}
