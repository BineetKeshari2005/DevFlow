import assert from "node:assert/strict";
import test from "node:test";
import { getAddedLines, preparePullRequestContext } from "./pull-requests.ts";

const pullRequest = {
  number: 42,
  title: "Handle missing user",
  body: "Avoid a crash when user is absent.",
  state: "open" as const,
  draft: false,
  html_url: "https://github.com/acme/app/pull/42",
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-10-02T10:00:00Z",
  merged_at: null,
  additions: 2,
  deletions: 1,
  changed_files: 1,
  user: { login: "octocat" },
  base: { ref: "main", sha: "base-sha" },
  head: { ref: "fix/user", sha: "head-sha" },
};

test("maps added lines to new-side line numbers across diff hunks", () => {
  const lines = getAddedLines([
    "@@ -10,3 +10,4 @@",
    " const current = true",
    "-const oldValue = 1",
    "+const newValue = 2",
    "+return newValue",
    "@@ -30,1 +31,2 @@",
    "+const lastLine = true",
  ].join("\n"));

  assert.deepEqual([...lines], [[11, "const newValue = 2"], [12, "return newValue"], [31, "const lastLine = true"]]);
});

test("caps diff context and marks truncated coverage", () => {
  const prepared = preparePullRequestContext({
    repositoryFullName: "acme/app",
    pullRequest,
    files: [{ filename: "src/auth.ts", status: "modified", additions: 1, deletions: 0, changes: 1, patch: "x".repeat(60_100) }],
    moreFilesAvailable: false,
  });

  assert.equal(prepared.context.repository, "acme/app");
  assert.equal(prepared.context.files[0].patch?.length, 60_000);
  assert.equal(prepared.coverage.diffTruncated, true);
  assert.equal(prepared.coverage.diffCharacters, 60_000);
});

test("reports changed files whose patch is unavailable", () => {
  const prepared = preparePullRequestContext({
    repositoryFullName: "acme/app",
    pullRequest,
    files: [{ filename: "image.png", status: "modified", additions: 0, deletions: 0, changes: 0 }],
    moreFilesAvailable: false,
  });

  assert.equal(prepared.coverage.patchesUnavailable, 1);
  assert.equal(prepared.context.files[0].patch, null);
});
