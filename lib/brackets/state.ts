export type MatchResult = {
  /** Winning team name (must be a participant; else treated as cleared). */
  winner?: string;
  scoreA?: number | null;
  scoreB?: number | null;
};
export type BracketState = { results: Record<string, MatchResult>; updatedAt?: string };
export function emptyState(): BracketState { return { results: {} }; }
export function isValidState(value: unknown): value is BracketState {
  if (!value || typeof value !== "object") return false;
  const r = (value as { results?: unknown }).results;
  return !!r && typeof r === "object" && !Array.isArray(r);
}
