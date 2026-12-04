import { z } from "zod";

const types = ["feat", "fix", "refactor", "docs", "test", "chore", "perf"] as const;

export const CommitMessageSchema = z.object({
  type: z.enum(types),
  scope: z.string().max(30).nullable(),
  subject: z.string().min(3).max(72),
  body: z.string().max(500).nullable(),
}).transform((value) => ({
  ...value,
  message: `${value.type}${value.scope ? `(${value.scope})` : ""}: ${value.subject}${value.body ? `\n\n${value.body}` : ""}`,
}));

export type CommitMessage = z.infer<typeof CommitMessageSchema>;
