import assert from "node:assert/strict";
import test from "node:test";
import { IssueExplanationSchema } from "./issue-schema.ts";

test("accepts a complete issue explanation with a clearly nullable hypothesis", () => {
  const result = IssueExplanationSchema.safeParse({
    simpleExplanation: "The page fails when a profile has no avatar.",
    requiredWork: "Handle a missing avatar without breaking the profile page.",
    rootCauseHypothesis: "A component may assume the avatar URL is always present.",
    implementationPlan: ["Find the profile avatar rendering path.", "Add a fallback for missing URLs."],
    technicalConsiderations: ["Keep the fallback accessible."],
    suggestedTests: ["Render a profile with no avatar URL."],
    edgeCases: ["An empty URL should use the same fallback."],
  });

  assert.equal(result.success, true);
});

test("rejects malformed or extra fields in the structured issue response", () => {
  const result = IssueExplanationSchema.safeParse({
    simpleExplanation: "It needs a fix.",
    requiredWork: "Fix it.",
    rootCauseHypothesis: null,
    implementationPlan: [],
    technicalConsiderations: [],
    suggestedTests: [],
    edgeCases: [],
    privateToken: "must not be accepted",
  });

  assert.equal(result.success, false);
});
