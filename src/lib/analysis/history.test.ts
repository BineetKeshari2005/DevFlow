import assert from "node:assert/strict";
import test from "node:test";
import { formatAnalysisTitle } from "./history.ts";

test("formats titles from analysis source metadata", () => {
  assert.equal(formatAnalysisTitle({ title: "Crash on startup" }, "ISSUE", "23"), "Crash on startup");
  assert.equal(formatAnalysisTitle({ from: "2026-12-01", to: "2026-12-02" }, "DAILY_REPORT", null), "Developer report · 2026-12-01 – 2026-12-02");
  assert.equal(formatAnalysisTitle(null, "COMMIT_MESSAGE", null), "Generated commit message");
});

test("bounds externally supplied titles", () => {
  assert.equal(formatAnalysisTitle({ title: "x".repeat(500) }, "PULL_REQUEST", "1").length, 180);
});
