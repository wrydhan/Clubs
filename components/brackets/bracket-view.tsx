"use client";

import { useEffect, useState } from "react";
import { RULES, TEAMS, TOURNAMENT } from "@/lib/brackets/spec";
import { resolveBracket, type ResolvedMatch } from "@/lib/brackets/resolve";
import type { Slot } from "@/lib/brackets/spec";
import type { BracketState } from "@/lib/brackets/state";

type Props = { slug: string; initialState: BracketState };


function seedOf(name: string | null): number | null {
  if (!name) return null;
  return TEAMS.find((t) => t.name === name)?.seed ?? null;
}

function slotLabel(def: ResolvedMatch["def"], slot: Slot, byId: Record<string, ResolvedMatch>): string {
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

function slotIsKnown(m: ResolvedMatch, side: "A" | "B"): boolean {
  const t = side === "A" ? m.teamA : m.teamB;
  return !!t;
}

function ScoreBoxes({ value }: { value: number | null | undefined }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[2px] border border-[#DCE7F6] text-[11px] font-semibold text-[#0B2559]">
        {value ?? ""}
      </span>
      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[2px] border border-[#DCE7F6] text-[11px] text-[#64748B]">
        {value ?? ""}
      </span>
    </span>
  );
}

function MatchCard({ m, byId }: { m: ResolvedMatch; byId: Record<string, ResolvedMatch> }) {
  const aLabel = slotLabel(m.def, m.def.slotA, byId);
  const bLabel = slotLabel(m.def, m.def.slotB, byId);
  const aKnown = slotIsKnown(m, "A");
  const bKnown = slotIsKnown(m, "B");
  const aWin = !!m.winner && m.teamA?.name === m.winner;
  const bWin = !!m.winner && m.teamB?.name === m.winner;
  const scoreA = m.result?.scoreA ?? null;
  const scoreB = m.result?.scoreB ?? null;
  const aScore = m.result && (m.result.scoreA != null || m.result.scoreB != null) ? scoreA : null;
  const bScore = m.result && (m.result.scoreA != null || m.result.scoreB != null) ? scoreB : null;

  const rowBase = "flex h-8 items-center justify-between gap-2 px-3 text-[12.5px] leading-none";
  const nameCls = (win: boolean, known: boolean) =>
    win ? "font-bold text-[#0B2559]" : known ? "font-medium text-[#1E293B]" : "font-normal text-[#475569]";

  return (
    <div className="flex overflow-hidden rounded-[5px] border border-[#DCE7F6] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex w-10 shrink-0 items-center justify-center bg-[#EEF4FF] text-[11px] font-bold tracking-wide text-[#0052CC]">
        {m.def.id}
      </div>
      <div className="min-w-0 flex-1 divide-y divide-[#E2E8F0]">
        <div className={rowBase}>
          <span className={nameCls(aWin, aKnown)}>
            {m.teamA?.name ? `${seedOf(m.teamA.name) ? `[${seedOf(m.teamA.name)}] ` : ""}${m.teamA.name}` : aLabel}
            {aWin ? "  ✓" : ""}
          </span>
          <ScoreBoxes value={aScore} />
        </div>
        <div className={rowBase}>
          <span className={nameCls(bWin, bKnown)}>
            {m.teamB?.name ? `${seedOf(m.teamB.name) ? `[${seedOf(m.teamB.name)}] ` : ""}${m.teamB.name}` : bLabel}
            {bWin ? "  ✓" : ""}
          </span>
          <ScoreBoxes value={bScore} />
        </div>
      </div>
    </div>
  );
}

function ColHeader({ label }: { label: string }) {
  return (
    <div className="pb-3 text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-[#0052CC]">
      {label}
    </div>
  );
}

function ConnectorPairPair({ fork }: { fork: boolean }) {
  if (!fork) {
    return (
      <div className="relative flex-1">
        <span className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#2563EB]" />
      </div>
    );
  }
  return (
    <div className="relative flex-1">
      <span className="absolute left-0 top-[25%] h-[2px] w-1/2 bg-[#2563EB]" />
      <span className="absolute left-0 top-[75%] h-[2px] w-1/2 bg-[#2563EB]" />
      <span className="absolute left-1/2 top-[25%] h-1/2 w-[2px] -translate-x-1/2 bg-[#2563EB]" />
      <span className="absolute left-1/2 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#2563EB]" />
    </div>
  );
}

function ConnectorCol({ pairs, forks }: { pairs: number; forks: boolean[] }) {
  return (
    <div className="flex w-10 shrink-0 flex-col py-[36px]">
      {Array.from({ length: pairs }).map((_, i) => (
        <ConnectorPairPair key={i} fork={forks[i] ?? true} />
      ))}
    </div>
  );
}

function ChampionBlock({ label, name }: { label: string; name: string }) {
  return (
    <div className="mt-8 border-t border-[#94A3B8] pt-3">
      <div className="text-[15px] font-extrabold uppercase tracking-[0.06em] text-[#0052CC]">{label}</div>
      <div className="mt-1 text-[19px] font-extrabold leading-tight text-[#0B2559]">{name}</div>
    </div>
  );
}

function WinnersBracket({ byId }: { byId: Record<string, ResolvedMatch> }) {
  const pick = (...ids: string[]) => ids.map((id) => byId[id]).filter(Boolean);
  const r16 = pick("M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8");
  const qf = pick("QF1", "QF2", "QF3", "QF4");
  const sf = pick("SF1", "SF2");
  const f = pick("F");
  const champ = f[0]?.winner ?? "Founder Hooper of All Hoopers";

  return (
    <div>
      <div className="flex min-w-[1080px] items-stretch">
        <div className="flex-1">
          <ColHeader label="Round of 16" />
          <div className="flex flex-col justify-around gap-3">
            {r16.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
          </div>
        </div>
        <ConnectorCol pairs={4} forks={[true, true, true, true]} />
        <div className="flex-1">
          <ColHeader label="Quarterfinals" />
          <div className="flex flex-col justify-around gap-3">
            {qf.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
          </div>
        </div>
        <ConnectorCol pairs={2} forks={[true, true]} />
        <div className="flex-1">
          <ColHeader label="Semifinals" />
          <div className="flex flex-col justify-around gap-3">
            {sf.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
          </div>
        </div>
        <ConnectorCol pairs={1} forks={[true]} />
        <div className="flex-1">
          <ColHeader label="Championship" />
          <div className="flex flex-col justify-center">
            {f.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
            <ChampionBlock label="Main Champion" name={champ} />
          </div>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-[#64748B]">Live — refreshes every 5s. Winners&apos; losers drop into the Losers bracket below.</p>
    </div>
  );
}

function LosersBracket({ byId }: { byId: Record<string, ResolvedMatch> }) {
  const pick = (...ids: string[]) => ids.map((id) => byId[id]).filter(Boolean);
  const r1 = pick("L1", "L2", "L3", "L4");
  const r2 = pick("L5", "L6", "L7", "L8");
  const qf = pick("L9", "L10");
  const sf = pick("L11", "L12");
  const lf = pick("LF");
  const champ = lf[0]?.winner ?? "Winner";
  const fromLabel = (id: string) => {
    const map: Record<string, string> = {
      L5: "From QF3", L6: "From QF4", L7: "From QF1", L8: "From QF2",
      L11: "From SF2", L12: "From SF1",
    };
    return map[id] ?? "";
  };
  const WithFrom = ({ m }: { m: ResolvedMatch }) => {
    const lbl = fromLabel(m.def.id);
    return (
      <div>
        <MatchCard m={m} byId={byId} />
        {lbl ? <div className="pt-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B]">{lbl}</div> : null}
      </div>
    );
  };

  return (
    <div>
      <div className="flex min-w-[1180px] items-stretch">
        <div className="flex-1">
          <ColHeader label="Round 1" />
          <div className="flex flex-col justify-around gap-3">
            {r1.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
          </div>
        </div>
        <ConnectorCol pairs={4} forks={[false, false, false, false]} />
        <div className="flex-1">
          <ColHeader label="Round 2" />
          <div className="flex flex-col justify-around gap-3">
            {r2.map((m) => <WithFrom key={m.def.id} m={m} />)}
          </div>
        </div>
        <ConnectorCol pairs={2} forks={[true, true]} />
        <div className="flex-1">
          <ColHeader label="Quarterfinals" />
          <div className="flex flex-col justify-around gap-3">
            {qf.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
          </div>
        </div>
        <ConnectorCol pairs={2} forks={[false, false]} />
        <div className="flex-1">
          <ColHeader label="Semifinals" />
          <div className="flex flex-col justify-around gap-3">
            {sf.map((m) => <WithFrom key={m.def.id} m={m} />)}
          </div>
        </div>
        <ConnectorCol pairs={1} forks={[true]} />
        <div className="flex-1">
          <ColHeader label="Losers Final" />
          <div className="flex flex-col justify-center">
            {lf.map((m) => <MatchCard key={m.def.id} m={m} byId={byId} />)}
            <ChampionBlock label="Consolation Winner" name={champ} />
          </div>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-[#64748B]">Second-chance bracket — losers from Winners drop in as shown.</p>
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
      <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-8">
        <SiteHead />

        <section className="pt-8">
          <SectionHead tag="03 / Winners Bracket" title="Road to the championship" sub="15 teams / Main championship" />
          <div className="overflow-x-auto pb-2">
            <WinnersBracket byId={byId} />
          </div>
          <SiteFoot pg="04 / 08" />
        </section>

        <section className="border-t border-[#D0D7DE] pt-8">
          <SectionHead tag="04 / Losers Bracket" title="The second-chance bracket" sub="Consolation championship" />
          <div className="overflow-x-auto pb-2">
            <LosersBracket byId={byId} />
          </div>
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
