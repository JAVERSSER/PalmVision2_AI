import "server-only";
import type { PalmAnalysis } from "./ai-schemas";

/** Maps a palm analysis that isn't usable to a user-facing error code (or null if fine). */
export function palmProblem(analysis: PalmAnalysis): string | null {
  if (!analysis.isPalm) return "not_a_palm";
  if (!analysis.clearEnough) return analysis.problem === "none" ? "lines_not_visible" : analysis.problem;
  return null;
}
