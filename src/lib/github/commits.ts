import { z } from "zod";

export const GitHubCommitSummarySchema = z.object({
  sha: z.string().regex(/^[a-f0-9]{40}$/i),
  html_url: z.string().url(),
  commit: z.object({
    message: z.string(),
    author: z.object({ name: z.string().nullable(), date: z.string().datetime({ offset: true }).nullable() }).nullable(),
  }),
  author: z.object({ login: z.string() }).nullable(),
});

export const GitHubCommitSchema = GitHubCommitSummarySchema.extend({
  files: z.array(z.object({
    filename: z.string().min(1),
    status: z.string(),
    additions: z.number().int().nonnegative(),
    deletions: z.number().int().nonnegative(),
    patch: z.string().optional(),
  })).optional(),
});

export type GitHubCommitSummary = z.infer<typeof GitHubCommitSummarySchema>;
export type GitHubCommit = z.infer<typeof GitHubCommitSchema>;

export function prepareCommitDiff(files: GitHubCommit["files"], maxCharacters = 50_000) {
  let diff = "";
  let filesIncluded = 0;
  let patchesUnavailable = 0;
  let truncated = false;
  for (const file of (files ?? []).slice(0, 100)) {
    if (!file.patch) { patchesUnavailable += 1; continue; }
    const section = `diff -- ${file.filename} (${file.status}, +${file.additions}/-${file.deletions})\n${file.patch}\n\n`;
    const remaining = maxCharacters - diff.length;
    if (remaining <= 0) { truncated = true; break; }
    if (section.length > remaining) {
      diff += section.slice(0, remaining);
      filesIncluded += 1;
      truncated = true;
      break;
    }
    diff += section;
    filesIncluded += 1;
  }
  if ((files?.length ?? 0) > 100) truncated = true;
  return { diff, filesIncluded, patchesUnavailable, truncated, totalFiles: files?.length ?? 0 };
}
