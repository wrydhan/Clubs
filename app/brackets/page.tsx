
import type { Metadata } from "next";
import { BracketView } from "@/components/brackets/bracket-view";
import { getBracketState } from "@/lib/brackets/store";
import { TOURNAMENT_SLUG } from "@/lib/brackets/spec";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "3v3 Basketball Brackets — Founders, Inc. Clubs",
  description: "Live Winners and Losers brackets for the Founders, Inc. 3v3 basketball tournament.",
};

export default async function BracketsPage() {
  const state = await getBracketState(TOURNAMENT_SLUG);
  return <BracketView slug={TOURNAMENT_SLUG} initialState={state} />;
}
