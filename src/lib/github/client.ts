import { z } from "zod";

const apiRoot = "https://api.github.com";

export class GitHubApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly retryAfter: string | null, public readonly rateLimited: boolean) {
    super(message);
    this.name = "GitHubApiError";
  }
}

export const GitHubUserSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  name: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
});

export const GitHubRepositorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  full_name: z.string(),
  description: z.string().nullable(),
  html_url: z.string().url(),
  language: z.string().nullable(),
  default_branch: z.string(),
  visibility: z.string().optional(),
  private: z.boolean(),
  updated_at: z.string().datetime({ offset: true }),
  stargazers_count: z.number().int().nonnegative(),
  forks_count: z.number().int().nonnegative(),
});

export type GitHubRepository = z.infer<typeof GitHubRepositorySchema>;

export async function githubRequest(path: string, token?: string) {
  const response = await fetch(`${apiRoot}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const message = response.status === 404 ? "GitHub resource was not found." : "GitHub API request failed.";
    const retryAfter = response.headers.get("retry-after");
    const rateLimited = response.status === 429 || (response.status === 403 && (response.headers.get("x-ratelimit-remaining") === "0" || retryAfter !== null));
    throw new GitHubApiError(response.status, message, retryAfter, rateLimited);
  }
  return response;
}

export function githubErrorResponse(error: unknown) {
  if (error instanceof GitHubApiError) {
    if (error.status === 401) return Response.json({ error: "GitHub authorization expired. Reconnect your account." }, { status: 401 });
    if (error.status === 403) {
      return Response.json({ error: error.rateLimited ? "GitHub rate limit reached. Try again shortly." : "GitHub access was denied." }, { status: error.rateLimited ? 429 : 403, headers: error.retryAfter ? { "Retry-After": error.retryAfter } : undefined });
    }
    if (error.status === 429) return Response.json({ error: "GitHub rate limit reached. Try again shortly." }, { status: 429, headers: error.retryAfter ? { "Retry-After": error.retryAfter } : undefined });
    return Response.json({ error: error.message }, { status: error.status === 404 ? 404 : 502 });
  }
  return Response.json({ error: "GitHub is temporarily unavailable." }, { status: 502 });
}
