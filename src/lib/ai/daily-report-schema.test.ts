import assert from "node:assert/strict";
import test from "node:test";
import { DailyReportSchema } from "./daily-report-schema.ts";

test("accepts a structured report with no unsupported pending work", () => {
  const report = DailyReportSchema.parse({ progressSummary: "Published a reporting endpoint.", completedWork: ["Added daily report API"], pullRequestActivity: [], issueActivity: [], otherActivity: [], pendingWork: [] });
  assert.equal(report.pendingWork.length, 0);
});

test("rejects malformed report output and excessive items", () => {
  assert.equal(DailyReportSchema.safeParse({ progressSummary: "", completedWork: [], pullRequestActivity: [], issueActivity: [], otherActivity: [], pendingWork: [] }).success, false);
  assert.equal(DailyReportSchema.safeParse({ progressSummary: "Done", completedWork: Array.from({ length: 13 }, () => "task"), pullRequestActivity: [], issueActivity: [], otherActivity: [], pendingWork: [] }).success, false);
});
