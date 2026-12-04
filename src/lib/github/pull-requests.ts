import { z } from "zod";

export const PullRequestSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string().nullable(),
  state: z.enum(["open", "closed"]),
  draft: z.boolean().optional().default(false),
  html_url: z.string().url(),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
  merged_at: z.string().datetime({ offset: true }).nullable(),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  changed_files: z.number().int().nonnegative(),
  user: z.object({ login: z.string() }),
  base: z.object({ ref: z.string(), sha: z.string() }),
  head: z.object({ ref: z.string(), sha: z.string() }),
});

export const PullRequestFileSchema = z.object({
  filename: z.string().min(1),
  status: z.string(),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  changes: z.number().int().nonnegative(),
  patch: z.string().optional(),
});

export type PullRequestFile = z.infer<typeof PullRequestFileSchema>;

export function getAddedLines(patch: string | undefined) {
  const lines = new Map<number, string>();
  if (!patch) return lines;
  let newLine: number | null = null;
  for (const line of patch.split("\n")) {
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLine = Number(hunk[1]);
    } else if (newLine !== null && line.startsWith("+") && !line.startsWith("+++")) {
      lines.set(newLine, line.slice(1));
      newLine += 1;
    } else if (newLine !== null && line.startsWith(" ")) {
      newLine += 1;
    } else if (newLine !== null && line.startsWith("\\")) {
      continue;
    }
  }
  return lines;
}

const MAX_FILES = 100;
const MAX_DIFF_CHARS = 60_000;

export function preparePullRequestContext(input: {
  repositoryFullName: string;
  pullRequest: z.infer<typeof PullRequestSchema>;
  files: PullRequestFile[];
  moreFilesAvailable: boolean;
}) {
  const limitedFiles = input.files.slice(0, MAX_FILES);
  let remainingChars = MAX_DIFF_CHARS;
  let diffTruncated = input.moreFilesAvailable || input.files.length > MAX_FILES;
  let patchesUnavailable = 0;
  const lineMap = new Map<string, Map<number, string>>();
  const contextFiles = limitedFiles.map((file) => {
    const patch = file.patch ?? "";
    if (!file.patch) patchesUnavailable += 1;
    const includedPatch = patch.slice(0, Math.max(0, remainingChars));
    remainingChars -= includedPatch.length;
    if (includedPatch.length < patch.length) diffTruncated = true;
    lineMap.set(file.filename, getAddedLines(includedPatch));
    return {
      path: file.filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
      patch: includedPatch || null,
    };
  });

  return {
    context: {
      repository: input.repositoryFullName,
      pullRequest: {
        number: input.pullRequest.number,
        title: input.pullRequest.title.slice(0, 500),
        description: input.pullRequest.body?.slice(0, 8_000) ?? null,
        state: input.pullRequest.state,
        author: input.pullRequest.user.login,
        sourceBranch: input.pullRequest.head.ref,
        targetBranch: input.pullRequest.base.ref,
        changedFileCount: input.pullRequest.changed_files,
      },
      files: contextFiles,
    },
    lineMap,
    coverage: {
      filesAvailable: input.files.length,
      totalFiles: input.pullRequest.changed_files,
      moreFilesAvailable: input.moreFilesAvailable || input.files.length > MAX_FILES,
      diffTruncated,
      patchesUnavailable,
      diffCharacters: MAX_DIFF_CHARS - remainingChars,
    },
  };
}
