import specJson from "@/data/brackets/spec.json";

export type Slot =
  | { type: "seed"; seed: number }
  | { type: "bye"; label: string }
  | { type: "winner" | "loser"; matchId: string; fallback: string };

export type Advance = { matchId: string; slot: "A" | "B" } | null;

export type MatchDef = {
  id: string;
  bracket: "winners" | "losers";
  round: string;
  slotA: Slot;
  slotB: Slot;
  winnerTo: Advance;
  loserTo: Advance;
  autoAdvanceSeed?: number;
  autoAdvanceFrom?: { type: "loser"; matchId: string };
  title?: string;
};

export type TeamDef = { seed: number; name: string; players: string[]; sub: string | null };

export type RulesSummary = Record<string, string>;

const spec = specJson as {
  tournament: { slug: string; title: string; subtitle: string; date: string; venue: string; format: string; note: string };
  teams: TeamDef[];
  matches: MatchDef[];
  rulesSummary: RulesSummary;
};

export const TOURNAMENT = spec.tournament;
export const TOURNAMENT_SLUG = spec.tournament.slug;
export const TEAMS: TeamDef[] = spec.teams;
export const MATCHES: MatchDef[] = spec.matches;
export const RULES: RulesSummary = spec.rulesSummary;
export const MATCH_BY_ID: Record<string, MatchDef> = Object.fromEntries(MATCHES.map((m) => [m.id, m]));
export const TEAM_BY_NAME: Record<string, TeamDef> = Object.fromEntries(TEAMS.map((t) => [t.name, t]));
export const TEAM_BY_SEED: Record<number, TeamDef> = Object.fromEntries(TEAMS.map((t) => [t.seed, t]));

/** Dependency order: winners then losers (L1-L4 depend only on M losers). */
export const ORDERED_MATCHES: MatchDef[] = [...MATCHES].sort((a, b) => {
  const rank = (id: string) => {
    if (id.startsWith("M")) return 0;
    if (id.startsWith("QF")) return 1;
    if (id.startsWith("SF")) return 2;
    if (id === "F") return 3;
    if (/^L[1-4]$/.test(id)) return 4;
    if (/^L[5-8]$/.test(id)) return 5;
    if (/^L(9|10)$/.test(id)) return 6;
    if (/^L(11|12)$/.test(id)) return 7;
    return 8; // LF
  };
  return rank(a.id) - rank(b.id);
});

/** Children that consume a match's winner/loser (for cascade clearing). */
export const CHILDREN: Record<string, { to: string; slot: "A" | "B"; from: "winner" | "loser" }[]> = {};
for (const m of MATCHES) {
  if (m.winnerTo) (CHILDREN[m.id] ??= []).push({ to: m.winnerTo.matchId, slot: m.winnerTo.slot, from: "winner" });
  if (m.loserTo) (CHILDREN[m.id] ??= []).push({ to: m.loserTo.matchId, slot: m.loserTo.slot, from: "loser" });
}
