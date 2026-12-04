import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { AIProviderNotConfiguredError, AIProviderRequestError, createAIProvider } from "@/lib/ai/provider";
import { reviewPullRequest } from "@/lib/ai/pull-request-review";
import { validateReviewCitations } from "@/lib/ai/review-validation";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { preparePullRequestContext, PullRequestFileSchema, PullRequestSchema } from "@/lib/github/pull-requests";
import { readJsonLimited } from "@/lib/http/read-json-limited";

const RequestSchema = z.object({
  repositoryId: z.string().min(1).max(64),
  pullNumber: z.number().int().positive().max(1_000_000),
});

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });
  const requestBody = await readJsonLimited(request, 4_096);
  if (requestBody.status === "too_large") return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  const body = RequestSchema.safeParse(requestBody.status === "ok" ? requestBody.value : null);
  if (!body.success) return NextResponse.json({ error: "Choose a repository and valid pull request." }, { status: 400 });

  let provider;
  try {
    provider = createAIProvider();
  } catch (error) {
    if (error instanceof AIProviderNotConfiguredError) return NextResponse.json({ error: "Configure an AI provider before analyzing pull requests." }, { status: 503 });
    return NextResponse.json({ error: "AI provider setup is invalid." }, { status: 503 });
  }

  try {
    const [repository, connection] = await Promise.all([
      db.repository.findFirst({ where: { id: body.data.repositoryId, userId, visibility: "public" } }),
      db.gitHubConnection.findUnique({ where: { userId } }),
    ]);
    if (!repository) return NextResponse.json({ error: "This repository is not available to your account." }, { status: 404 });
    if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub before analyzing a pull request." }, { status: 409 });

    const [owner, repo] = repository.fullName.split("/");
    if (!owner || !repo) return NextResponse.json({ error: "Repository metadata is invalid." }, { status: 409 });
    const token = decryptGitHubToken(connection.encryptedAccessToken);
    const encodedRepository = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const pullResponse = await githubRequest(`${encodedRepository}/pulls/${body.data.pullNumber}`, token);
    const parsedPull = PullRequestSchema.safeParse(await pullResponse.json());
    if (!parsedPull.success) return NextResponse.json({ error: "GitHub returned pull request data in an unexpected format." }, { status: 502 });

    const filesResponse = await githubRequest(`${encodedRepository}/pulls/${body.data.pullNumber}/files?per_page=100&page=1`, token);
    const parsedFiles = PullRequestFileSchema.array().safeParse(await filesResponse.json());
    if (!parsedFiles.success) return NextResponse.json({ error: "GitHub returned changed-file data in an unexpected format." }, { status: 502 });
    const moreFilesAvailable = /rel="next"/.test(filesResponse.headers.get("link") ?? "") || parsedPull.data.changed_files > parsedFiles.data.length;
    const prepared = preparePullRequestContext({ repositoryFullName: repository.fullName, pullRequest: parsedPull.data, files: parsedFiles.data, moreFilesAvailable });

    let review;
    try {
      review = await reviewPullRequest(prepared.context, provider);
    } catch (error) {
      if (error instanceof AIProviderRequestError) return NextResponse.json({ error: "The AI provider could not complete this review. Try again later." }, { status: 502 });
      return NextResponse.json({ error: "The AI provider returned a review that did not match the required structure." }, { status: 502 });
    }

    const citationValidation = validateReviewCitations(review.findings, prepared.lineMap);
    const findings = citationValidation.findings;
    const coverage = {
      ...prepared.coverage,
      invalidFileReferences: citationValidation.invalidFileReferences,
      invalidLineReferences: citationValidation.invalidLineReferences,
      evidenceReclassified: citationValidation.evidenceReclassified,
      notes: [
        ...(prepared.coverage.moreFilesAvailable ? ["This pull request changed more files than were included in the review context."] : []),
        ...(prepared.coverage.diffTruncated ? ["The diff was truncated to stay within the review context limit."] : []),
        ...(prepared.coverage.patchesUnavailable ? [`${prepared.coverage.patchesUnavailable} changed file(s) had no patch available from GitHub.`] : []),
        ...(citationValidation.invalidFileReferences ? [`${citationValidation.invalidFileReferences} finding(s) with an unknown file reference were omitted.`] : []),
        ...(citationValidation.invalidLineReferences ? [`${citationValidation.invalidLineReferences} unsupported line reference(s) were removed.`] : []),
        ...(citationValidation.evidenceReclassified ? [`${citationValidation.evidenceReclassified} finding(s) without a verified code quote were reclassified as potential concerns.`] : []),
      ],
    };
    const result = { summary: review.summary, findings, notes: review.notes, coverage };
    const analysis = await db.analysis.create({
      data: {
        userId,
        repositoryId: repository.id,
        type: "PULL_REQUEST",
        externalReference: String(parsedPull.data.number),
        inputMetadata: {
          title: parsedPull.data.title,
          state: parsedPull.data.state,
          url: parsedPull.data.html_url,
          headSha: parsedPull.data.head.sha,
          baseSha: parsedPull.data.base.sha,
          changedFiles: parsedPull.data.changed_files,
        },
        result,
      },
      select: { id: true, createdAt: true },
    });
    return NextResponse.json({ analysisId: analysis.id, createdAt: analysis.createdAt, ...result });
  } catch (error) {
    if (error instanceof AIProviderRequestError) return NextResponse.json({ error: "The AI provider could not complete this review. Try again later." }, { status: 502 });
    if (error instanceof Error && error.name === "ZodError") return NextResponse.json({ error: "A connected service returned malformed data." }, { status: 502 });
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The review could not be completed. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
