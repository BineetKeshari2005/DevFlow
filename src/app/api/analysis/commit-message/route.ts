import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { AIProviderNotConfiguredError, AIProviderRequestError, createAIProvider } from "@/lib/ai/provider";
import { generateCommitMessage } from "@/lib/ai/commit-message";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { GitHubCommitSchema, prepareCommitDiff } from "@/lib/github/commits";
import { readJsonLimited } from "@/lib/http/read-json-limited";

const RequestSchema = z.object({
  repositoryId: z.string().min(1).max(64),
  diff: z.string().min(1).max(50_000).optional(),
  commitSha: z.string().regex(/^[a-f0-9]{7,40}$/i).optional(),
}).refine((value) => Boolean(value.diff) !== Boolean(value.commitSha), "Provide either a diff or a commit SHA.");

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });
  const requestBody = await readJsonLimited(request, 60_000);
  if (requestBody.status === "too_large") return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  const body = RequestSchema.safeParse(requestBody.status === "ok" ? requestBody.value : null);
  if (!body.success) return NextResponse.json({ error: "Provide one repository and either a diff (up to 50,000 characters) or a GitHub commit." }, { status: 400 });

  let provider;
  try { provider = createAIProvider(); }
  catch (error) {
    if (error instanceof AIProviderNotConfiguredError) return NextResponse.json({ error: "Configure an AI provider before generating commit messages." }, { status: 503 });
    return NextResponse.json({ error: "AI provider setup is invalid." }, { status: 503 });
  }

  try {
    const repository = await db.repository.findFirst({ where: { id: body.data.repositoryId, userId, visibility: "public" } });
    if (!repository) return NextResponse.json({ error: "This repository is not available to your account." }, { status: 404 });
    let source: "manual_diff" | "github_commit" = "manual_diff";
    let diff = body.data.diff ?? "";
    let commitSha: string | null = null;
    let metadata: Record<string, unknown> = {};

    if (body.data.commitSha) {
      const connection = await db.gitHubConnection.findUnique({ where: { userId } });
      if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub to analyze a commit." }, { status: 409 });
      const [owner, repo] = repository.fullName.split("/");
      if (!owner || !repo) return NextResponse.json({ error: "Repository metadata is invalid." }, { status: 409 });
      const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(body.data.commitSha)}`;
      const response = await githubRequest(path, decryptGitHubToken(connection.encryptedAccessToken));
      const parsed = GitHubCommitSchema.safeParse(await response.json());
      if (!parsed.success) return NextResponse.json({ error: "GitHub returned commit data in an unexpected format." }, { status: 502 });
      const prepared = prepareCommitDiff(parsed.data.files);
      if (!prepared.diff) return NextResponse.json({ error: "This commit has no available patch text. Supply its diff manually instead." }, { status: 422 });
      source = "github_commit";
      diff = prepared.diff;
      commitSha = parsed.data.sha;
      metadata = { url: parsed.data.html_url, originalMessage: parsed.data.commit.message.slice(0, 1000), files: prepared.totalFiles, filesIncluded: prepared.filesIncluded, patchesUnavailable: prepared.patchesUnavailable, truncated: prepared.truncated };
    }

    const message = await generateCommitMessage(diff, provider);
    const analysis = await db.analysis.create({
      data: {
        userId,
        repositoryId: repository.id,
        type: "COMMIT_MESSAGE",
        externalReference: commitSha,
        inputMetadata: { source, ...(commitSha ? { commitSha } : {}), ...metadata, diffCharacters: diff.length },
        result: message,
      },
      select: { id: true, createdAt: true },
    });
    return NextResponse.json({ analysisId: analysis.id, createdAt: analysis.createdAt, source, commitSha, message, coverage: { diffCharacters: diff.length, ...metadata } });
  } catch (error) {
    if (error instanceof AIProviderRequestError) return NextResponse.json({ error: "The AI provider could not generate a message. Try again later." }, { status: 502 });
    if (error instanceof Error && error.name === "ZodError") return NextResponse.json({ error: "A connected service returned malformed data." }, { status: 502 });
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The message could not be saved. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
