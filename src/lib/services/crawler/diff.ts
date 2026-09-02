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
      .filter(Boolean);
    if (part.added) {
      addedLines.push(...lines);
    } else if (part.removed) {
      removedLines.push(...lines);
    }
  }

  const hasChanges = addedLines.length > 0 || removedLines.length > 0;
  const diffSummary = hasChanges
    ? `Detected +${addedLines.length} additions and -${removedLines.length} deletions.`
    : "No text changes detected.";

  return {
    hasChanges,
    addedLines: addedLines.slice(0, 50),
    removedLines: removedLines.slice(0, 50),
    unifiedDiff: patch,
    diffSummary,
  };
}
