import type { ReviewFinding } from "./pull-request-review";

export function validateReviewCitations(findings: ReviewFinding[], addedLines: Map<string, Map<number, string>>) {
  let invalidFileReferences = 0;
  let invalidLineReferences = 0;
  let evidenceReclassified = 0;

  const validatedFindings = findings.flatMap((finding) => {
    if (finding.file !== null && !addedLines.has(finding.file)) {
      invalidFileReferences += 1;
      return [];
    }

    const addedLineText = finding.file && finding.line ? addedLines.get(finding.file)?.get(finding.line) : undefined;
    if (finding.line !== null && addedLineText === undefined) {
      invalidLineReferences += 1;
      return [{ ...finding, line: null, basis: "potential" as const }];
    }

    if (finding.basis === "evidence" && (!finding.file || !finding.line || !addedLineText || !addedLineText.includes(finding.evidence.trim()))) {
      evidenceReclassified += 1;
      return [{ ...finding, basis: "potential" as const }];
    }

    return [finding];
  });

  return { findings: validatedFindings, invalidFileReferences, invalidLineReferences, evidenceReclassified };
}
