"use client";

import { useEffect, useState } from "react";
import { RULES, TEAMS, TOURNAMENT } from "@/lib/brackets/spec";
import { resolveBracket, type ResolvedMatch } from "@/lib/brackets/resolve";
import type { Slot } from "@/lib/brackets/spec";
import type { BracketState } from "@/lib/brackets/state";

type Props = { slug: string; initialState: BracketState };

const COL_W = 240;
const CONN_W = 40;
const CARD_H = 64;
const HEADER_H = 36;

function seedOf(name: string | null): number | null {
  if (!name) return null;
  return TEAMS.find((t) => t.name === name)?.seed ?? null;
}

function slotLabel(slot: Slot, byId: Record<string, ResolvedMatch>): string {
  if (slot.type === "seed") {
    const t = TEAMS.find((x) => x.seed === slot.seed);
    return t ? `[${slot.seed}] ${t.name}` : `Seed ${slot.seed}`;
  }
  if (slot.type === "bye") return slot.label || "BYE";
  const src = byId[slot.matchId];
  if (slot.type === "winner" && src?.winner) {
    const s = seedOf(src.winner);
    return s ? `[${s}] ${src.winner}` : src.winner;
  }
  if (slot.type === "loser" && src?.winner) {
    const w = src.winner;
    const loser = w === src.teamA?.name ? src.teamB?.name : src.teamA?.name;
    if (loser) {
      const s = seedOf(loser);
      return s ? `[${s}] ${loser}` : loser;
    }
    return slot.fallback;
  }
  return slot.fallback || slot.matchId;
}

function ScoreBoxes({ value }: { value: number | null | undefined }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[2px] border border-[#DCE7F6] text-[11px] font-semibold text-[#0B2559]">{value ?? ""}</span>
      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[2px] border border-[#DCE7F6]" />
    </span>
  );
}

function MatchCard({ m, byId, fromLabel }: { m: ResolvedMatch; byId: Record<string, ResolvedMatch>; fromLabel?: string }) {
  const aLabel = slotLabel(m.def.slotA, byId);
  const bLabel = slotLabel(m.def.slotB, byId);
  const aWin = !!m.winner && m.teamA?.name === m.winner;
  const bWin = !!m.winner && m.teamB?.name === m.winner;
  const hasScore = m.result && (m.result.scoreA != null || m.result.scoreB != null);
  const rowBase = "flex h-8 items-center justify-between gap-2 px-3 text-[12.5px] leading-none";
  const nameCls = (win: boolean, known: boolean) => win ? "font-bold text-[#0B2559]" : known ? "font-medium text-[#1E293B]" : "font-normal text-[#475569]";
  const disp = (team: { name: string } | null, label: string) => {
    if (!team) return label;
    const s = seedOf(team.name);
    return s ? `[${s}] ${team.name}` : team.name;
  };
  return (
    <div>
      <div className="flex h-16 overflow-hidden rounded-[5px] border border-[#DCE7F6] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex w-10 shrink-0 items-center justify-center bg-[#EEF4FF] text-[11px] font-bold tracking-wide text-[#0052CC]">{m.def.id}</div>
        <div className="min-w-0 flex-1 divide-y divide-[#E2E8F0]">
          <div className={rowBase}>
            <span className={`truncate ${nameCls(aWin, !!m.teamA)}`}>{disp(m.teamA, aLabel)}{aWin ? "  ✓" : ""}</span>
            <ScoreBoxes value={hasScore ? m.result?.scoreA : null} />
          </div>
          <div className={rowBase}>
            <span className={`truncate ${nameCls(bWin, !!m.teamB)}`}>{disp(m.teamB, bLabel)}{bWin ? "  ✓" : ""}</span>
            <ScoreBoxes value={hasScore ? m.result?.scoreB : null} />
          </div>
        </div>
      </div>
      {fromLabel ? <div className="pt-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{fromLabel}</div> : null}
    </div>
  );
}

type Pos = { col: number; row: number; span: number };
type Edge = [string, string];

function posXY(p: Pos, rowH: number) {
  const x = p.col * (COL_W + CONN_W);
  const y = p.row * rowH + (p.span * rowH - CARD_H) / 2;
  const cy = p.row * rowH + (p.span * rowH) / 2;
  return { x, y, cy, right: x + COL_W, left: x };
}

function BracketTree({ cols, rowH, positions, edges, byId, fromMap }: {
  cols: string[];
  rowH: number;
  positions: Record<string, Pos>;
  edges: Edge[];
  byId: Record<string, ResolvedMatch>;
  fromMap?: Record<string, string>;
}) {
  const rows = Math.max(...Object.values(positions).map((p) => p.row + p.span));
  const totalW = cols.length * COL_W + (cols.length - 1) * CONN_W;
  const totalH = rows * rowH;
  const paths = edges.map(([from, to]) => {
    const a = positions[from]; const b = positions[to];
    if (!a || !b) return null;
    const A = posXY(a, rowH); const B = posXY(b, rowH);
    const midX = A.right + CONN_W / 2;
    if (Math.abs(A.cy - B.cy) < 0.5) return `M ${A.right} ${A.cy} H ${B.left}`;
    return `M ${A.right} ${A.cy} H ${midX} V ${B.cy} H ${B.left}`;
  }).filter(Boolean) as string[];

  return (
    <div className="relative" style={{ width: totalW, height: HEADER_H + totalH }}>
      <div className="flex" style={{ height: HEADER_H }}>
        {cols.map((c, i) => (
          <div key={c} className="flex items-end pb-2 text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-[#0052CC]" style={{ width: COL_W, marginRight: i < cols.length - 1 ? CONN_W : 0 }}>{c}</div>
        ))}
      </div>
      <svg className="absolute left-0" style={{ top: HEADER_H, width: totalW, height: totalH }} viewBox={`0 0 ${totalW} ${totalH}`} fill="none" aria-hidden="true">
        {paths.map((d, i) => <path key={i} d={d} stroke="#2563EB" strokeWidth="2" />)}
      </svg>
      <div className="absolute left-0" style={{ top: HEADER_H, width: totalW, height: totalH }}>
        {Object.entries(positions).map(([id, p]) => {
          const m = byId[id];
          if (!m) return null;
          const { x, y } = posXY(p, rowH);
          return (
            <div key={id} className="absolute" style={{ left: x, top: y, width: COL_W }}>
              <MatchCard m={m} byId={byId} fromLabel={fromMap?.[id]} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChampionBlock({ label, name, top, left }: { label: string; name: string; top: number; left: number }) {
  return (
    <div className="absolute border-t border-[#94A3B8] pt-3" style={{ top, left, width: COL_W }}>
      <div className="text-[15px] font-extrabold uppercase tracking-[0.06em] text-[#0052CC]">{label}</div>
      <div className="mt-1 text-[19px] font-extrabold leading-tight text-[#0B2559]">{name}</div>
    </div>
  );
}

function WinnersBracket({ byId }: { byId: Record<string, ResolvedMatch> }) {
  const rowH = 80;
  const positions: Record<string, Pos> = {
    M1:{col:0,row:0,span:1}, M2:{col:0,row:1,span:1}, M3:{col:0,row:2,span:1}, M4:{col:0,row:3,span:1},
    M5:{col:0,row:4,span:1}, M6:{col:0,row:5,span:1}, M7:{col:0,row:6,span:1}, M8:{col:0,row:7,span:1},
    QF1:{col:2,row:0,span:2}, QF2:{col:2,row:2,span:2}, QF3:{col:2,row:4,span:2}, QF4:{col:2,row:6,span:2},
    SF1:{col:4,row:0,span:4}, SF2:{col:4,row:4,span:4},
    F:{col:6,row:0,span:8},
  };
  const edges: Edge[] = [["M1","QF1"],["M2","QF1"],["M3","QF2"],["M4","QF2"],["M5","QF3"],["M6","QF3"],["M7","QF4"],["M8","QF4"],["QF1","SF1"],["QF2","SF1"],["QF3","SF2"],["QF4","SF2"],["SF1","F"],["SF2","F"]];
  const champ = byId["F"]?.winner ?? "Founder Hooper of All Hoopers";
  const totalW = 4 * COL_W + 3 * CONN_W;
  const fPos = posXY(positions.F, rowH);
  return (
    <div className="relative" style={{ width: totalW }}>
      <BracketTree cols={["Round of 16","Quarterfinals","Semifinals","Championship"]} rowH={rowH} positions={positions} edges={edges} byId={byId} />
      <ChampionBlock label="Main Champion" name={champ} left={fPos.x} top={HEADER_H + fPos.y + CARD_H + 16} />
      <div style={{ height: 120 }} />
      <p className="text-[11px] text-[#64748B]">Live — refreshes every 5s. Winners losers drop into the Losers bracket below.</p>
    </div>
  );
}

function LosersBracket({ byId }: { byId: Record<string, ResolvedMatch> }) {
  const rowH = 88;
  const positions: Record<string, Pos> = {
    L1:{col:0,row:0,span:1}, L2:{col:0,row:1,span:1}, L3:{col:0,row:2,span:1}, L4:{col:0,row:3,span:1},
    L5:{col:2,row:0,span:1}, L6:{col:2,row:1,span:1}, L7:{col:2,row:2,span:1}, L8:{col:2,row:3,span:1},
    L9:{col:4,row:0,span:2}, L10:{col:4,row:2,span:2},
    L11:{col:6,row:0,span:2}, L12:{col:6,row:2,span:2},
    LF:{col:8,row:0,span:4},
  };
  const edges: Edge[] = [["L1","L5"],["L2","L6"],["L3","L7"],["L4","L8"],["L5","L9"],["L6","L9"],["L7","L10"],["L8","L10"],["L9","L11"],["L10","L12"],["L11","LF"],["L12","LF"]];
  const fromMap: Record<string, string> = { L5:"From QF3", L6:"From QF4", L7:"From QF1", L8:"From QF2", L11:"From SF2", L12:"From SF1" };
  const champ = byId["LF"]?.winner ?? "Winner";
  const totalW = 5 * COL_W + 4 * CONN_W;
  const lfPos = posXY(positions.LF, rowH);
  return (
    <div className="relative" style={{ width: totalW }}>
      <BracketTree cols={["Round 1","Round 2","Quarterfinals","Semifinals","Losers Final"]} rowH={rowH} positions={positions} edges={edges} byId={byId} fromMap={fromMap} />
      <ChampionBlock label="Consolation Winner" name={champ} left={lfPos.x} top={HEADER_H + lfPos.y + CARD_H + 16} />
      <div style={{ height: 120 }} />
      <p className="text-[11px] text-[#64748B]">Second-chance bracket — losers from Winners drop in as shown.</p>
    </div>
  );
}

function SectionHead({ tag, title, sub }: { tag: string; title: string; sub: string }) {
  return (
    <div className="pb-6">
      <div className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#0052CC]">{tag}</div>
      <h2 className="mt-2 font-sans text-[40px] font-extrabold leading-none tracking-[-0.02em] text-[#0B2559]">{title}</h2>
      <p className="mt-2 text-[14px] text-[#475569]">{sub}</p>
    </div>
  );
}

function SiteHead() {
  return (
    <div className="flex items-center justify-between border-b border-[#D0D7DE] pb-3">
      <span className="text-[14px] font-extrabold uppercase tracking-[0.02em] text-[#0F172A]">Founders, Inc.</span>
      <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#64748B]">Mon 12.14.26 / Moscone Rec Center</span>
    </div>
  );
}

function SiteFoot({ pg }: { pg: string }) {
  return (
    <div className="mt-10 flex items-center justify-between border-t border-[#D0D7DE] pt-3">
      <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#64748B]">3v3 Basketball / Event Packet / 15 Teams</span>
      <span className="text-[13px] font-bold text-[#0B2559]">{pg}</span>
    </div>
  );
}

export function BracketView({ slug, initialState }: Props) {
  const [state, setState] = useState<BracketState>(initialState);
  const [showRosters, setShowRosters] = useState(false);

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

  return (
    <main className="bg-white text-[#0F172A]">
      <div className="h-[6px] w-full bg-[#0052CC]" />
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8">
        <SiteHead />

        <section className="pt-8">
          <SectionHead tag="03 / Winners Bracket" title="Road to the championship" sub="15 teams / Main championship" />
          <div className="overflow-x-auto pb-2"><WinnersBracket byId={byId} /></div>
          <SiteFoot pg="04 / 08" />
        </section>

        <section className="border-t border-[#D0D7DE] pt-8">
          <SectionHead tag="04 / Losers Bracket" title="The second-chance bracket" sub="Consolation championship" />
          <div className="overflow-x-auto pb-2"><LosersBracket byId={byId} /></div>
          <SiteFoot pg="05 / 08" />
        </section>

        <section className="mt-10 border-t border-[#D0D7DE] pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[15px] font-extrabold uppercase tracking-[0.08em] text-[#0B2559]">Teams</h3>
            <button onClick={() => setShowRosters((v) => !v)} className="rounded-[4px] border border-[#DCE7F6] px-3 py-1.5 text-[12px] font-bold text-[#0052CC] hover:bg-[#EEF4FF]">
              {showRosters ? "Hide rosters" : "Show rosters"}
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TEAMS.map((t) => (
              <div key={t.seed} className="rounded-[5px] border border-[#DCE7F6] bg-white px-4 py-3">
                <div className="text-[14px] font-bold text-[#0B2559]">[{t.seed}] {t.name}</div>
                {showRosters ? (
                  <ul className="mt-1 list-disc pl-5 text-[13px] text-[#475569]">
                    {t.players.map((p) => <li key={p}>{p}</li>)}
                    {t.sub ? <li>Sub: {t.sub}</li> : null}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <details className="mt-8 rounded-[5px] border border-[#DCE7F6] px-4 py-3">
          <summary className="cursor-pointer text-[12px] font-bold uppercase tracking-[0.1em] text-[#0052CC]">Rules</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-[#475569]">
            {Object.entries(RULES).map(([k, v]) => <li key={k}><span className="font-semibold text-[#0B2559]">{k}:</span> {v}</li>)}
          </ul>
        </details>

        <p className="mt-6 pb-4 text-[12px] text-[#64748B]">
          {TOURNAMENT.title} · {TOURNAMENT.subtitle} · {TOURNAMENT.venue} · {TOURNAMENT.format}. Public view — scores update from the editor automatically.
        </p>
      </div>
    </main>
  );
}
