import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { emptyState, isValidState, type BracketState } from "./state";
import { clearedState } from "./resolve";
import { TOURNAMENT_SLUG } from "./spec";

const SLUG_RE = /^[a-zA-Z0-9-]{1,80}$/;
export function validSlug(s: string) { return SLUG_RE.test(s); }
function supaUrl() { return (process.env.BRACKET_SUPABASE_URL || "").replace(/\/+$/, ""); }
function supaKey() { return (process.env.BRACKET_SUPABASE_SERVICE_ROLE_KEY || "").trim(); }
function headers() {
  return { apikey: supaKey(), Authorization: `Bearer ${supaKey()}`, "Content-Type": "application/json" };
}
function localFile(slug: string) {
  const dir = process.env.BRACKET_STATE_DIR ? path.resolve(process.env.BRACKET_STATE_DIR) : path.join(process.cwd(), "data", "brackets");
  return path.join(dir, `${slug}.local.json`);
}
async function readLocal(slug: string): Promise<BracketState | null> {
  try { const raw = await fs.readFile(localFile(slug), "utf8"); const v = JSON.parse(raw); return isValidState(v) ? v : null; }
  catch { return null; }
}
async function writeLocal(slug: string, state: BracketState) {
  const file = localFile(slug);
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await fs.rename(tmp, file);
  } catch {
    const fb = path.join(os.tmpdir(), "clubs-brackets", `${slug}.json`);
    await fs.mkdir(path.dirname(fb), { recursive: true });
    await fs.writeFile(fb, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  }
}
async function supaRead(slug: string): Promise<BracketState | null> {
  if (!supaUrl() || !supaKey()) return null;
  const res = await fetch(`${supaUrl()}/rest/v1/clubs_brackets?slug=eq.${encodeURIComponent(slug)}&select=state,updated_at`, { headers: headers(), cache: "no-store" });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ state: unknown; updated_at?: string }>;
  const row = rows[0]; if (!row || !isValidState(row.state)) return null;
  return row.state;
}
async function supaWrite(slug: string, state: BracketState): Promise<boolean> {
  if (!supaUrl() || !supaKey()) return false;
  // POST with on_conflict=slug upserts on the slug primary key
  const res = await fetch(`${supaUrl()}/rest/v1/clubs_brackets?on_conflict=slug`, {
    method: "POST",
    headers: { ...headers(), Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify([{ slug, state }]),
  });
  return res.ok;
}
export async function getBracketState(slug: string): Promise<BracketState> {
  if (slug !== TOURNAMENT_SLUG) throw new Error("Unknown tournament");
  const remote = await supaRead(slug).catch(() => null);
  if (remote) return clearedState(remote);
  const local = await readLocal(slug);
  if (local) {
    const cleaned = clearedState(local);
    await supaWrite(slug, cleaned).catch(() => false);
    return cleaned;
  }
  const seed = emptyState();
  await supaWrite(slug, seed).catch(() => false);
  await writeLocal(slug, seed).catch(() => {});
  return seed;
}
export async function saveBracketState(slug: string, next: BracketState): Promise<BracketState> {
  if (slug !== TOURNAMENT_SLUG) throw new Error("Unknown tournament");
  const cleaned: BracketState = { ...clearedState(next), updatedAt: new Date().toISOString() };
  const ok = await supaWrite(slug, cleaned).catch(() => false);
  if (!ok) await writeLocal(slug, cleaned);
  return cleaned;
}
