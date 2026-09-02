import * as diff from "diff";

export interface DiffResult {
  hasChanges: boolean;
  addedLines: string[];
  removedLines: string[];
  unifiedDiff: string;
  diffSummary: string;
}

export function computeTextDiff(
  previousText: string,
  currentText: string,
): DiffResult {
  if (!previousText) {
    return {
      hasChanges: true,
      addedLines: currentText.split("\n").slice(0, 30),
      removedLines: [],
      unifiedDiff: "",
      diffSummary: "Initial snapshot captured.",
    };
  }

  const patch = diff.createTwoFilesPatch(
    "previous",
    "current",
    previousText,
    currentText,
  );
  const changes = diff.diffLines(previousText, currentText);

  const addedLines: string[] = [];
  const removedLines: string[] = [];

  for (const part of changes) {
    const lines = part.value
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (part.added) {
      addedLines.push(...lines);
    } else if (part.removed) {
      removedLines.push(...lines);
    }
  }

  // Filter out identical lines that might have shifted positions slightly
  const uniqueAdded = addedLines.filter((l) => !removedLines.includes(l));
  const uniqueRemoved = removedLines.filter((l) => !addedLines.includes(l));

  const hasChanges = uniqueAdded.length > 0 || uniqueRemoved.length > 0;
  const diffSummary = hasChanges
    ? `Detected +${uniqueAdded.length} additions and -${uniqueRemoved.length} deletions.`
    : "No text changes detected.";

  return {
    hasChanges,
    addedLines: (uniqueAdded.length > 0 ? uniqueAdded : addedLines).slice(0, 15),
    removedLines: (uniqueRemoved.length > 0 ? uniqueRemoved : removedLines).slice(0, 15),
    unifiedDiff: patch,
    diffSummary,
  };
}
