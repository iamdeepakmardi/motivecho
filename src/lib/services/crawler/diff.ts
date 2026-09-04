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

  // Fast O(N) Edge Line Diff: Clamp to 30,000 chars to cover full pages while guaranteeing sub-millisecond execution
  const prevClamped = previousText.slice(0, 30000);
  const currClamped = currentText.slice(0, 30000);

  const prevLines = prevClamped
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const currLines = currClamped
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const prevSet = new Set(prevLines);
  const currSet = new Set(currLines);

  const uniqueAdded = currLines.filter((l) => !prevSet.has(l));
  const uniqueRemoved = prevLines.filter((l) => !currSet.has(l));

  // Deduplicate lines in added/removed
  const distinctAdded = Array.from(new Set(uniqueAdded));
  const distinctRemoved = Array.from(new Set(uniqueRemoved));

  const hasChanges = distinctAdded.length > 0 || distinctRemoved.length > 0;
  const diffSummary = hasChanges
    ? `Detected +${distinctAdded.length} additions and -${distinctRemoved.length} deletions.`
    : "No text changes detected.";

  // Generate clean unified diff format
  const unifiedDiff = hasChanges
    ? [
        "--- previous",
        "+++ current",
        ...distinctRemoved.slice(0, 10).map((l) => `-${l}`),
        ...distinctAdded.slice(0, 10).map((l) => `+${l}`),
      ].join("\n")
    : "";

  return {
    hasChanges,
    addedLines: distinctAdded.slice(0, 15),
    removedLines: distinctRemoved.slice(0, 15),
    unifiedDiff,
    diffSummary,
  };
}
