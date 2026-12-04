import assert from "node:assert/strict";
import test from "node:test";
import { CommitMessageSchema } from "./commit-message-schema.ts";

test("formats a Conventional Commit with an optional scope and body", () => {
  const message = CommitMessageSchema.parse({ type: "fix", scope: "auth", subject: "handle expired sessions", body: "Clear the stale cookie before redirecting." });
  assert.equal(message.message, "fix(auth): handle expired sessions\n\nClear the stale cookie before redirecting.");
});

test("rejects unsupported types and subjects longer than 72 characters", () => {
  assert.equal(CommitMessageSchema.safeParse({ type: "build", scope: null, subject: "do work", body: null }).success, false);
  assert.equal(CommitMessageSchema.safeParse({ type: "feat", scope: null, subject: "a".repeat(73), body: null }).success, false);
});
