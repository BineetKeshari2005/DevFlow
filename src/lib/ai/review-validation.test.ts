import assert from "node:assert/strict";
import test from "node:test";
import { validateReviewCitations } from "./review-validation.ts";
import type { ReviewFinding } from "./pull-request-review";

function finding(overrides: Partial<ReviewFinding> = {}): ReviewFinding {
  return {
    title: "Guard against a missing user",
    severity: "High",
    category: "bug",
    basis: "evidence",
    description: "The branch returns before the user is checked.",
    evidence: "if (!user)",
    file: "src/auth.ts",
    line: 4,
    suggestion: "Check the user before reading its properties.",
    ...overrides,
  };
}

test("keeps an evidence finding only when its quote matches a changed line", () => {
  const result = validateReviewCitations(
    [finding()],
    new Map([["src/auth.ts", new Map([[4, "if (!user) return redirect();"]])]]),
  );

  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].basis, "evidence");
  assert.equal(result.findings[0].line, 4);
  assert.equal(result.evidenceReclassified, 0);
});

test("drops unknown files and downgrades unsupported line references", () => {
  const result = validateReviewCitations(
    [finding({ file: "src/unknown.ts" }), finding({ line: 99 })],
    new Map([["src/auth.ts", new Map([[4, "if (!user) return redirect();"]])]]),
  );

  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].line, null);
  assert.equal(result.findings[0].basis, "potential");
  assert.equal(result.invalidFileReferences, 1);
  assert.equal(result.invalidLineReferences, 1);
});

test("downgrades evidence claims without a file, line, or exact code quote", () => {
  const findings = [
    finding({ file: null, line: null }),
    finding({ evidence: "the user can be missing" }),
  ];
  const result = validateReviewCitations(findings, new Map([["src/auth.ts", new Map([[4, "if (!user) return redirect();"]])]]));

  assert.deepEqual(result.findings.map((item) => item.basis), ["potential", "potential"]);
  assert.equal(result.evidenceReclassified, 2);
});
