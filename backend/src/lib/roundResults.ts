import type { RoundResultsRecord } from './records.js';

/**
 * Pure, isolated, and unit-tested per project-plan.md's "system-computed, never manually
 * entered" requirement for `round_results_put`. Takes the numeric values of every posted Card at
 * close time — order doesn't matter, ties in mode are all reported.
 */
export function computeRoundResults(values: number[]): RoundResultsRecord {
  if (values.length === 0) {
    return { mean: 0, median: 0, modes: [], postedCount: 0 };
  }

  const sorted = [...values].sort((a, b) => a - b);

  const mean = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;

  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
      : (sorted[mid] as number);

  const counts = new Map<number, number>();
  for (const v of sorted) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const maxCount = Math.max(...counts.values());
  const modes = [...counts.entries()]
    .filter(([, count]) => count === maxCount)
    .map(([value]) => value)
    .sort((a, b) => a - b);

  return { mean, median, modes, postedCount: sorted.length };
}
