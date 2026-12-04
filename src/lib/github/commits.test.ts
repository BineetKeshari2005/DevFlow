import assert from "node:assert/strict";
import test from "node:test";
import { prepareCommitDiff } from "./commits.ts";

test("bounds a commit diff and reports unavailable patches", () => {
  const prepared = prepareCommitDiff([
    { filename: "src/a.ts", status: "modified", additions: 1, deletions: 0, patch: "@@ -1 +1 @@\n-old\n+new" },
    { filename: "binary.png", status: "modified", additions: 0, deletions: 0 },
  ], 100);
  assert.match(prepared.diff, /src\/a\.ts/);
  assert.equal(prepared.filesIncluded, 1);
  assert.equal(prepared.patchesUnavailable, 1);
  assert.equal(prepared.totalFiles, 2);
  assert.equal(prepared.truncated, false);
});

test("truncates oversized patches to the configured limit", () => {
  const prepared = prepareCommitDiff([{ filename: "big.txt", status: "modified", additions: 100, deletions: 0, patch: "x".repeat(500) }], 80);
  assert.equal(prepared.diff.length, 80);
  assert.equal(prepared.truncated, true);
});
