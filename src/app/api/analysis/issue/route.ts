import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { AIProviderNotConfiguredError, AIProviderRequestError, createAIProvider } from "@/lib/ai/provider";
import { explainIssue } from "@/lib/ai/issue-explainer";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { GitHubIssueSchema } from "@/lib/github/issues";
import { parsePublicGitHubItemLink } from "@/lib/github/public-links";
import { readJsonLimited } from "@/lib/http/read-json-limited";

const OwnedRequestSchema = z.object({ repositoryId: z.string().min(1).max(64), issueNumber: z.number().int().positive().max(1_000_000) }).strict();
const PublicLinkRequestSchema = z.object({ url: z.string().min(1).max(500) }).strict();
const RequestSchema = z.union([OwnedRequestSchema, PublicLinkRequestSchema]);
const PublicRepositorySchema = z.object({ id: z.number().int().positive(), full_name: z.string().min(3), private: z.boolean() });
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });
  const requestBody = await readJsonLimited(request, 4_096);
  if (requestBody.status === "too_large") return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  const body = RequestSchema.safeParse(requestBody.status === "ok" ? requestBody.value : null);
  if (!body.success) return NextResponse.json({ error: "Paste a GitHub issue link or choose a repository and issue." }, { status: 400 });

  let provider;
  try {
    provider = createAIProvider();
  } catch (error) {
    if (error instanceof AIProviderNotConfiguredError) return NextResponse.json({ error: "Configure an AI provider before explaining issues." }, { status: 503 });
    return NextResponse.json({ error: "AI provider setup is invalid." }, { status: 503 });
  }

  try {
    let repositoryId: string | null = null;
    let repositoryFullName: string;
    let owner: string;
    let repo: string;
    let issueNumber: number;
    let token: string | undefined;

    if ("url" in body.data) {
      const link = parsePublicGitHubItemLink(body.data.url, "issue");
      if (!link) return NextResponse.json({ error: "Use a link like https://github.com/owner/repo/issues/123." }, { status: 400 });
      const repositoryResponse = await githubRequest(`/repos/${encodeURIComponent(link.owner)}/${encodeURIComponent(link.repo)}`);
      const publicRepository = PublicRepositorySchema.safeParse(await repositoryResponse.json());
      if (!publicRepository.success) return NextResponse.json({ error: "GitHub returned repository data in an unexpected format." }, { status: 502 });
      if (publicRepository.data.private) return NextResponse.json({ error: "Only public GitHub repositories can be analyzed by link." }, { status: 404 });
      repositoryFullName = publicRepository.data.full_name;
      [owner, repo] = repositoryFullName.split("/");
      issueNumber = link.number;
    } else {
      const [repository, connection] = await Promise.all([
        db.repository.findFirst({ where: { id: body.data.repositoryId, userId, visibility: "public" } }),
        db.gitHubConnection.findUnique({ where: { userId } }),
      ]);
      if (!repository) return NextResponse.json({ error: "This repository is not available to your account." }, { status: 404 });
      if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED") return NextResponse.json({ error: "Connect GitHub before explaining an issue." }, { status: 409 });
      [owner, repo] = repository.fullName.split("/");
      if (!owner || !repo) return NextResponse.json({ error: "Repository metadata is invalid." }, { status: 409 });
      repositoryId = repository.id;
      repositoryFullName = repository.fullName;
      issueNumber = body.data.issueNumber;
      token = decryptGitHubToken(connection.encryptedAccessToken);
    }

    if (!owner || !repo) return NextResponse.json({ error: "Repository metadata is invalid." }, { status: 502 });
    const path = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${issueNumber}`;
    const issueResponse = await githubRequest(path, token);
    const parsedIssue = GitHubIssueSchema.safeParse(await issueResponse.json());
    if (!parsedIssue.success) return NextResponse.json({ error: "GitHub returned issue data in an unexpected format." }, { status: 502 });
    const issue = parsedIssue.data;
    if (issue.pull_request) return NextResponse.json({ error: "That number is a pull request. Choose a GitHub issue instead." }, { status: 400 });

    let explanation;
    try {
      explanation = await explainIssue({
        title: issue.title.slice(0, 500),
        description: issue.body?.slice(0, 12_000) ?? null,
        labels: issue.labels.map((label) => label.name).slice(0, 30),
        author: issue.user?.login ?? null,
        state: issue.state,
        createdAt: issue.created_at,
        updatedAt: issue.updated_at,
        comments: issue.comments,
      }, provider);
    } catch (error) {
      if (error instanceof AIProviderRequestError) return NextResponse.json({ error: "The AI provider could not complete this explanation. Try again later." }, { status: 502 });
      return NextResponse.json({ error: "The AI provider returned an explanation that did not match the required structure." }, { status: 502 });
    }

    const analysis = await db.analysis.create({
      data: {
        userId,
        repositoryId,
        type: "ISSUE",
        externalReference: String(issue.number),
        inputMetadata: {
          title: issue.title,
          repositoryFullName,
          state: issue.state,
          url: issue.html_url,
          labels: issue.labels.map((label) => label.name),
          author: issue.user?.login ?? null,
          createdAt: issue.created_at,
          updatedAt: issue.updated_at,
        },
        result: explanation,
      },
      select: { id: true, createdAt: true },
    });

    return NextResponse.json({
      analysisId: analysis.id,
      createdAt: analysis.createdAt,
      issue: {
        number: issue.number,
        title: issue.title,
        body: issue.body?.slice(0, 12_000) ?? null,
        state: issue.state,
        url: issue.html_url,
        author: issue.user?.login ?? "Unknown author",
        labels: issue.labels.map((label) => label.name),
      },
      repositoryFullName,
      explanation,
    });
  } catch (error) {
    if (error instanceof AIProviderRequestError) return NextResponse.json({ error: "The AI provider could not complete this explanation. Try again later." }, { status: 502 });
    if (error instanceof Error && error.name === "ZodError") return NextResponse.json({ error: "A connected service returned malformed data." }, { status: 502 });
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The explanation could not be completed. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
