export type AnalysisHistoryType = "PULL_REQUEST" | "ISSUE" | "COMMIT_MESSAGE" | "DAILY_REPORT";

export function formatAnalysisTitle(metadata: unknown, type: AnalysisHistoryType, reference: string | null) {
  if (typeof metadata === "object" && metadata !== null && "title" in metadata && typeof metadata.title === "string") return metadata.title.slice(0, 180);
  if (type === "DAILY_REPORT" && typeof metadata === "object" && metadata !== null && "from" in metadata && "to" in metadata) return `Developer report · ${String(metadata.from)} – ${String(metadata.to)}`;
  if (type === "COMMIT_MESSAGE") return "Generated commit message";
  if (type === "PULL_REQUEST") return `Pull request #${reference ?? "?"}`;
  if (type === "ISSUE") return `Issue #${reference ?? "?"}`;
  return "Analysis";
}
