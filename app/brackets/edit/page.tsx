
import { BracketEditor } from "@/components/brackets/bracket-editor";
import { getBracketState } from "@/lib/brackets/store";
import { TOURNAMENT_SLUG } from "@/lib/brackets/spec";

export const dynamic = "force-dynamic";

export default async function EditPage() {
  const state = await getBracketState(TOURNAMENT_SLUG);
  return <BracketEditor slug={TOURNAMENT_SLUG} initialState={state} />;
}
