
"use client";

import { useMemo, useState } from "react";
import { TOURNAMENT } from "@/lib/brackets/spec";
import { resolveBracket, clearedState } from "@/lib/brackets/resolve";
import type { BracketState } from "@/lib/brackets/state";

type Props = { slug: string; initialState: BracketState };

function num(v: string): number | null {
  const n = Number(v);
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 999 ? n : null;
}

export function BracketEditor({ slug, initialState }: Props) {
  const [state, setState] = useState<BracketState>(initialState);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"winners" | "losers">("winners");
  const [roundSel, setRoundSel] = useState("");

  const resolved = resolveBracket(state);
  const list = resolved.filter((m) => m.def.bracket === tab);
  const rounds = useMemo(() => Array.from(new Set(list.map((m) => m.def.round))), [list]);
  const active = roundSel || rounds[0] || "";
  const visible = list.filter((m) => m.def.round === active);

  const save = async (next: BracketState) => {
    const cleaned = clearedState(next);
    setState(cleaned);
    setSaving(true);
    try {
      const r = await fetch(`/api/brackets/${encodeURIComponent(slug)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleaned),
      });
      if (!r.ok) throw new Error("save failed");
      setMsg("Saved " + new Date().toLocaleTimeString());
    } catch {
      setMsg("Save failed — retry");
    } finally { setSaving(false); }
  };

  const setWinner = (id: string, winner: string) => {
    const results = { ...state.results };
    const prev = results[id];
    const winnerScores = prev?.winner === winner;
    if (winnerScores) delete results[id];
    else results[id] = { ...prev, winner };
    save({ ...state, results });
  };
  const setScore = (id: string, side: "A" | "B", v: string) => {
    const results = { ...state.results };
    results[id] = { ...results[id], [side === "A" ? "scoreA" : "scoreB"]: num(v) };
    save({ ...state, results });
  };
  const resetMatch = (id: string) => {
    const results = { ...state.results };
    delete results[id];
    save({ ...state, results });
  };
  const resetAll = () => {
    if (window.confirm("Reset the whole tournament?")) save({ results: {} });
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <span className="label">Courtside editor</span>
      <h1 className="font-serif mt-2 text-3xl">{TOURNAMENT.title} — editor</h1>
      <p className="mt-1 text-sm opacity-70">{saving ? "Saving…" : msg || "Tap a team to advance them."} Public board refreshes ~5s.</p>

      <div className="mt-4 flex gap-2 flex-wrap">
        <button onClick={() => { setTab("winners"); setRoundSel(""); }} className={tab === "winners" ? "pill-btn" : "pill-btn-secondary"}>Winners</button>
        <button onClick={() => { setTab("losers"); setRoundSel(""); }} className={tab === "losers" ? "pill-btn" : "pill-btn-secondary"}>Losers</button>
        <button onClick={resetAll} className="pill-btn-ghost">Reset tournament</button>
        <a href={`/brackets`} className="pill-btn-secondary">View public →</a>
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {rounds.map((r: string) => <button key={r} onClick={() => setRoundSel(r)} className={r === active ? "pill-btn" : "pill-btn-secondary"}>{r}</button>)}
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {visible.map((m) => (
          <div key={m.def.id} className="paper-card px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] opacity-60">{m.def.id} · {m.def.round}{m.isBye ? " · BYE (auto-advance)" : ""}</div>
            {m.isBye ? (
              <div className="mt-1 text-sm">Auto-advance: <strong>{m.winner ?? "—"}</strong></div>
            ) : (
              <>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[m.teamA, m.teamB].map((t, i: number) => {
                    const slot = i === 0 ? m.def.slotA : m.def.slotB;
                    const name = t?.name ?? (slot.type === "winner" || slot.type === "loser" ? slot.fallback : "TBD");
                    const isW = m.winner === name && t;
                    return (
                      <button key={i} disabled={!t} onClick={() => t && setWinner(m.def.id, name)}
                        className={isW ? "pill-btn" : "pill-btn-secondary"} aria-pressed={!!isW}>
                        {t ? name : name}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input inputMode="numeric" placeholder="A score" defaultValue={m.result?.scoreA ?? ""}
                    onBlur={(e) => setScore(m.def.id, "A", e.target.value)} className="paper-field !w-28 px-2 py-1 text-sm" />
                  <span className="opacity-50">:</span>
                  <input inputMode="numeric" placeholder="B score" defaultValue={m.result?.scoreB ?? ""}
                    onBlur={(e) => setScore(m.def.id, "B", e.target.value)} className="paper-field !w-28 px-2 py-1 text-sm" />
                  <button onClick={() => resetMatch(m.def.id)} className="pill-btn-ghost">Clear</button>
                </div>
              </>
            )}
          </div>
        ))}
        {visible.length === 0 ? <p className="opacity-60 text-sm">No matches here yet — play earlier rounds first.</p> : null}
      </div>

      <button
        className="pill-btn-ghost mt-6"
        onClick={async () => {
          const { signOut } = await import("@/app/brackets/edit/login/actions");
          await signOut();
        }}
      >
        Sign out
      </button>
      <p className="mt-2 font-mono text-[11px] opacity-50">PUT /api/brackets/{slug}</p>
    </main>
  );
}
