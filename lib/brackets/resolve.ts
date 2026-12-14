import { MATCH_BY_ID, ORDERED_MATCHES, TEAM_BY_SEED, type MatchDef, type Slot } from "./spec";
import type { BracketState, MatchResult } from "./state";

export type Participant = { name: string; seed: number | null; label: string };
export type ResolvedMatch = {
  def: MatchDef;
  teamA: Participant | null;
  teamB: Participant | null;
  result: MatchResult | null;
  winner: string | null;
  loser: string | null;
  isBye: boolean;
  isComplete: boolean;
  isReady: boolean;
};

function seedParticipant(seed: number): Participant {
  const t = TEAM_BY_SEED[seed];
  return { name: t?.name ?? `Seed ${seed}`, seed, label: t?.name ?? `Seed ${seed}` };
}

/** Pure resolve: unknown participants -> null; invalid winners -> cleared (cascade). */
export function resolveBracket(state: BracketState): ResolvedMatch[] {
  const byId: Record<string, ResolvedMatch> = {};
  const slotOf = (slot: Slot): Participant | null => {
    if (slot.type === "seed") return seedParticipant(slot.seed);
    if (slot.type === "bye") return null;
    const src = byId[slot.matchId];
    if (!src || !src.isComplete) return null;
    const name = slot.type === "winner" ? src.winner : src.loser;
    if (!name) return null;
    const seed = Object.values(TEAM_BY_SEED).find((t) => t.name === name)?.seed ?? null;
    return { name, seed, label: name };
  };

  for (const def of ORDERED_MATCHES) {
    const isBye = def.slotB.type === "bye" || def.slotA.type === "bye";
    const teamA = slotOf(def.slotA);
    const teamB = slotOf(def.slotB);
    // BYE: only one real participant
    let winner: string | null = null;
    let loser: string | null = null;
    let result: MatchResult | null = null;
    if (isBye) {
      const only = teamA ?? teamB;
      if (only) { winner = only.name; }
      result = winner ? { winner } : null;
    } else {
      const raw = state.results[def.id];
      if (raw?.winner && teamA && teamB && (raw.winner === teamA.name || raw.winner === teamB.name)) {
        winner = raw.winner;
        loser = winner === teamA.name ? teamB.name : teamA.name;
        result = raw;
      } else {
        result = raw ?? null;
      }
    }
    byId[def.id] = {
      def,
      teamA,
      teamB,
      result,
      winner,
      loser,
      isBye,
      isComplete: !!winner,
      isReady: !isBye && !!teamA && !!teamB && !winner,
    };
  }
  return Object.values(byId).sort((a, b) => ORDERED_MATCHES.findIndex((m) => m.id === a.def.id) - ORDERED_MATCHES.findIndex((m) => m.id === b.def.id));
}

/** Cleared state: drop any result whose winner is no longer a participant (upstream re-pick). */
export function clearedState(state: BracketState): BracketState {
  const resolved = resolveBracket(state);
  const results: Record<string, MatchResult> = {};
  for (const r of resolved) {
    if (r.isBye) continue;
    if (r.winner) results[r.def.id] = r.result ?? { winner: r.winner };
    else if (state.results[r.def.id] && (state.results[r.def.id].scoreA != null || state.results[r.def.id].scoreB != null)) {
      // Keep scores only if participants still exist; else drop.
      if (r.teamA || r.teamB) results[r.def.id] = { ...state.results[r.def.id], winner: undefined };
    }
  }
  return { results };
}

// Re-export for unused-import safety
export { MATCH_BY_ID };
