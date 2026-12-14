
"use client";

import { useEffect, useState } from "react";
import { RULES, TEAMS, TOURNAMENT } from "@/lib/brackets/spec";
import { resolveBracket, type ResolvedMatch } from "@/lib/brackets/resolve";
import type { Slot } from "@/lib/brackets/spec";
import type { BracketState } from "@/lib/brackets/state";

type Props = { slug: string; initialState: BracketState };

const winnersRounds = ["Round of 16", "Quarterfinals", "Semifinals", "Championship"];
const losersRounds = ["Round 1", "Round 2", "Quarterfinals", "Semifinals", "Losers Final"];

function slotLabel(def: ResolvedMatch["def"], slot: Slot, byId: Record<string, ResolvedMatch>): string {
  if (slot.type === "seed") {
    const t = TEAMS.find((x) => x.seed === slot.seed);
    return t ? `${slot.seed}. ${t.name}` : `Seed ${slot.seed}`;
  }
  if (slot.type === "bye") return slot.label || "BYE";
  const src = byId[slot.matchId];
  if (slot.type === "winner" && src?.winner) return src.winner;
  if (slot.type === "loser" && src?.winner) {
    const w = src.winner;
    return w === src.teamA?.name ? (src.teamB?.name ?? slot.fallback) : (src.teamA?.name ?? slot.fallback);
  }
  return slot.fallback || slot.matchId;
}

function MatchCard({ m, byId }: { m: ResolvedMatch; byId: Record<string, ResolvedMatch> }) {
  const a = slotLabel(m.def, m.def.slotA, byId);
  const b = slotLabel(m.def, m.def.slotB, byId);
  const wa = m.winner && m.teamA?.name === m.winner;
  const wb = m.winner && m.teamB?.name === m.winner;
  const score = m.result && (m.result.scoreA != null || m.result.scoreB != null)
    ? `  ${m.result.scoreA ?? "–"} : ${m.result.scoreB ?? "–"}` : "";
  return (
    <div className="paper-card !rounded-xl px-3 py-2 text-sm leading-snug">
      <div className="font-mono text-[10px] tracking-[0.12em] uppercase opacity-60">
        {m.def.id}{m.def.round ? ` · ${m.def.round}` : ""}{m.isBye ? " · BYE" : ""}
      </div>
      <div className={wa ? "font-semibold" : ""}>{m.teamA?.name ?? a}{wa ? " ✓" : ""}</div>
      <div className={wb ? "font-semibold" : ""}>{m.teamB?.name ?? b}{wb ? " ✓" : ""}</div>
      {score ? <div className="font-mono text-xs opacity-70">{score.trim()}</div> : null}
    </div>
  );
}

export function BracketView({ slug, initialState }: Props) {
  const [state, setState] = useState<BracketState>(initialState);
  const [showRosters, setShowRosters] = useState(false);
  const [tab, setTab] = useState<"winners" | "losers">("winners");
  const [roundSel, setRoundSel] = useState<string>("");

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/brackets/${encodeURIComponent(slug)}`, {
          cache: "no-store", headers: { "Cache-Control": "no-store" },
        });
        if (!r.ok) return;
        const j = (await r.json()) as { state?: BracketState };
        if (live && j?.state) setState(j.state);
      } catch {}
    };
    load();
    const id = setInterval(load, 5000);
    return () => { live = false; clearInterval(id); };
  }, [slug]);

  const resolved = resolveBracket(state);
  const byId: Record<string, ResolvedMatch> = Object.fromEntries(resolved.map((m) => [m.def.id, m]));
  const winners = resolved.filter((m) => m.def.bracket === "winners");
  const losers = resolved.filter((m) => m.def.bracket === "losers");
  const rounds = tab === "winners" ? winnersRounds : losersRounds;
  const active = roundSel || rounds[0];
  const inRound = (tab === "winners" ? winners : losers).filter((m) => m.def.round === active);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <span className="label">Founders, Inc. Clubs · 3v3 Basketball</span>
      <h1 className="font-serif mt-2 text-4xl leading-none sm:text-5xl">{TOURNAMENT.title}</h1>
      <p className="mt-2 text-sm opacity-70">{TOURNAMENT.subtitle} · {TOURNAMENT.venue} · {TOURNAMENT.format}</p>
      <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] opacity-60">
        15 seeded teams · Winners + Losers brackets live · auto-refreshes every 5s
      </p>

      <div className="mt-5 flex gap-2">
        <button onClick={() => { setTab("winners"); setRoundSel(""); }} className={tab === "winners" ? "pill-btn" : "pill-btn-secondary"}>Winners</button>
        <button onClick={() => { setTab("losers"); setRoundSel(""); }} className={tab === "losers" ? "pill-btn" : "pill-btn-secondary"}>Losers</button>
        <button onClick={() => setShowRosters((v) => !v)} className="pill-btn-ghost">{showRosters ? "Hide rosters" : "Show rosters"}</button>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {rounds.map((r) => (
          <button key={r} onClick={() => setRoundSel(r)} className={r === active ? "pill-btn" : "pill-btn-secondary"}>{r}</button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {inRound.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
        {inRound.length === 0 ? <p className="opacity-60 text-sm">No matches in this round yet.</p> : null}
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-2xl">Teams</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEAMS.map((t) => (
            <div key={t.seed} className="paper-card px-4 py-3">
              <div className="font-serif text-lg">{t.seed}. {t.name}</div>
              {showRosters ? (
                <ul className="mt-1 list-disc pl-5 text-sm opacity-80">
                  {t.players.map((p) => <li key={p}>{p}</li>)}
                  {t.sub ? <li>Sub: {t.sub}</li> : null}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      <details className="paper-card mt-8 px-4 py-3">
        <summary className="cursor-pointer font-mono text-xs uppercase tracking-[0.12em]">Rules</summary>
        <ul className="mt-2 list-disc pl-5 text-sm opacity-80 space-y-1">
          {Object.entries(RULES).map(([k, v]) => <li key={k}><span className="font-semibold">{k}:</span> {v}</li>)}
        </ul>
      </details>
    </main>
  );
}
