import { z } from "zod";

const GitHubEventSchema = z.object({
  id: z.string(),
  type: z.string(),
  actor: z.object({ login: z.string() }),
  repo: z.object({ name: z.string() }),
  created_at: z.string().datetime({ offset: true }),
  payload: z.record(z.string(), z.unknown()).default({}),
});

export const GitHubEventsSchema = z.array(GitHubEventSchema);

export type GitHubActivity = {
  id: string;
  kind: "commit" | "pull_request" | "issue" | "other";
  action: string;
  repository: string;
  occurredAt: string;
  title: string;
  url: string | null;
};

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function string(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.slice(0, 500) : null;
}

function issueOrPull(event: z.infer<typeof GitHubEventSchema>, kind: "issue" | "pull_request", nestedKey: "issue" | "pull_request"): GitHubActivity {
  const item = record(event.payload[nestedKey]);
  const itemNumber = typeof item?.number === "number" ? item.number : null;
  const title = string(item?.title) ?? `${kind === "issue" ? "Issue" : "Pull request"}${itemNumber ? ` #${itemNumber}` : ""}`;
  const itemUrl = string(item?.html_url);
  const action = string(event.payload.action) ?? "updated";
  const merged = kind === "pull_request" && action === "closed" && item?.merged === true;
  return {
    id: event.id,
    kind,
    action: merged ? "merged" : action,
    repository: event.repo.name,
    occurredAt: event.created_at,
    title: `${title}${itemNumber && !title.includes(`#${itemNumber}`) ? ` (#${itemNumber})` : ""}`,
    url: itemUrl,
  };
}

export function normalizeGitHubEvents(input: unknown, login: string, from: Date, until: Date): GitHubActivity[] {
  const events = GitHubEventsSchema.parse(input);
  const normalized: GitHubActivity[] = [];
  for (const event of events) {
    const timestamp = new Date(event.created_at);
    if (event.actor.login.toLowerCase() !== login.toLowerCase() || timestamp < from || timestamp >= until) continue;

    if (event.type === "PushEvent") {
      const commits = Array.isArray(event.payload.commits) ? event.payload.commits : [];
      if (commits.length === 0) {
        normalized.push({ id: event.id, kind: "commit", action: "pushed changes", repository: event.repo.name, occurredAt: event.created_at, title: "Pushed changes (commit details unavailable)", url: null });
      } else {
        for (const [index, rawCommit] of commits.slice(0, 20).entries()) {
          const commit = record(rawCommit);
          const sha = string(commit?.sha);
          const message = string(commit?.message)?.split("\n", 1)[0] ?? "Commit message unavailable";
          normalized.push({ id: `${event.id}-${index}`, kind: "commit", action: "committed", repository: event.repo.name, occurredAt: event.created_at, title: message, url: sha ? `https://github.com/${event.repo.name}/commit/${encodeURIComponent(sha)}` : null });
        }
      }
    } else if (event.type === "PullRequestEvent") {
      normalized.push(issueOrPull(event, "pull_request", "pull_request"));
    } else if (event.type === "IssuesEvent") {
      normalized.push(issueOrPull(event, "issue", "issue"));
    } else if (event.type === "IssueCommentEvent") {
      const issue = record(event.payload.issue);
      const title = string(issue?.title) ?? "Issue conversation";
      const number = typeof issue?.number === "number" ? issue.number : null;
      normalized.push({ id: event.id, kind: "issue", action: "commented", repository: event.repo.name, occurredAt: event.created_at, title: `${title}${number ? ` (#${number})` : ""}`, url: string(issue?.html_url) });
    } else if (event.type === "CreateEvent" || event.type === "DeleteEvent" || event.type === "ReleaseEvent") {
      const action = event.type === "ReleaseEvent" ? (string(event.payload.action) ?? "published") : event.type === "CreateEvent" ? "created" : "deleted";
      const detail = string(event.payload.ref) ?? string(record(event.payload.release)?.name) ?? string(event.payload.ref_type) ?? "repository item";
      normalized.push({ id: event.id, kind: "other", action, repository: event.repo.name, occurredAt: event.created_at, title: detail, url: null });
    }
  }
  return normalized.slice(0, 300);
}
