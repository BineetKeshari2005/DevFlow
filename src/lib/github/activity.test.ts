import assert from "node:assert/strict";
import test from "node:test";
import { normalizeGitHubEvents } from "./activity.ts";

const from = new Date("2026-12-01T00:00:00.000Z");
const until = new Date("2026-12-03T00:00:00.000Z");

test("normalizes commits and accurately marks merged pull requests", () => {
  const activities = normalizeGitHubEvents([
    { id: "1", type: "PushEvent", actor: { login: "dev" }, repo: { name: "dev/app" }, created_at: "2026-12-01T12:00:00Z", payload: { commits: [{ sha: "abc123", message: "add daily summaries\nbody" }] } },
    { id: "2", type: "PullRequestEvent", actor: { login: "dev" }, repo: { name: "dev/app" }, created_at: "2026-12-02T12:00:00Z", payload: { action: "closed", pull_request: { number: 8, title: "Report endpoint", html_url: "https://github.com/dev/app/pull/8", merged: true } } },
  ], "dev", from, until);
  assert.equal(activities.length, 2);
  assert.equal(activities[0].kind, "commit");
  assert.equal(activities[0].title, "add daily summaries");
  assert.equal(activities[1].action, "merged");
  assert.equal(activities[1].url, "https://github.com/dev/app/pull/8");
});

test("filters other actors and events outside the requested period", () => {
  const activities = normalizeGitHubEvents([
    { id: "a", type: "IssuesEvent", actor: { login: "other" }, repo: { name: "dev/app" }, created_at: "2026-12-01T12:00:00Z", payload: { action: "opened", issue: { number: 1, title: "Other", html_url: "https://github.com/dev/app/issues/1" } } },
    { id: "b", type: "IssuesEvent", actor: { login: "dev" }, repo: { name: "dev/app" }, created_at: "2026-12-03T00:00:00Z", payload: { action: "opened", issue: { number: 2, title: "Late", html_url: "https://github.com/dev/app/issues/2" } } },
  ], "dev", from, until);
  assert.equal(activities.length, 0);
});
