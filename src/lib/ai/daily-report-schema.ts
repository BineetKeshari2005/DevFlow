import { z } from "zod";

export const DailyReportSchema = z.object({
  progressSummary: z.string().min(1).max(1000),
  completedWork: z.array(z.string().min(1).max(300)).max(12),
  pullRequestActivity: z.array(z.string().min(1).max(300)).max(12),
  issueActivity: z.array(z.string().min(1).max(300)).max(12),
  otherActivity: z.array(z.string().min(1).max(300)).max(12),
  pendingWork: z.array(z.string().min(1).max(300)).max(8),
});

export type DailyReport = z.infer<typeof DailyReportSchema>;
