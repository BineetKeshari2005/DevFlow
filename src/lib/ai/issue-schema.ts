import { z } from "zod";

export const IssueExplanationSchema = z.object({
  simpleExplanation: z.string().min(1).max(3000),
  requiredWork: z.string().min(1).max(3000),
  rootCauseHypothesis: z.string().max(2000).nullable(),
  implementationPlan: z.array(z.string().min(1).max(1000)).max(12),
  technicalConsiderations: z.array(z.string().min(1).max(1000)).max(12),
  suggestedTests: z.array(z.string().min(1).max(1000)).max(12),
  edgeCases: z.array(z.string().min(1).max(1000)).max(12),
}).strict();

export type IssueExplanation = z.infer<typeof IssueExplanationSchema>;
