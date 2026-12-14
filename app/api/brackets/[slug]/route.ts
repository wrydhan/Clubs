
import { NextResponse, type NextRequest } from "next/server";
import { getBracketState, saveBracketState, validSlug } from "@/lib/brackets/store";
import { clearedState } from "@/lib/brackets/resolve";
import { isValidState } from "@/lib/brackets/state";
import { TOURNAMENT_SLUG } from "@/lib/brackets/spec";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!validSlug(slug) || slug !== TOURNAMENT_SLUG) return NextResponse.json({ error: "not found" }, { status: 404 });
  const state = await getBracketState(slug);
  return NextResponse.json({ slug, state }, { headers: { "Cache-Control": "private, no-store" } });
}

async function write(req: NextRequest, ctx: { params: Promise<{ slug: string }> }, reset: boolean) {
  const { slug } = await ctx.params;
  if (!validSlug(slug) || slug !== TOURNAMENT_SLUG) return NextResponse.json({ error: "not found" }, { status: 404 });
  let body: unknown = { results: {} };
  if (!reset) {
    try { body = await req.json(); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  }
  if (reset) {
    const saved = await saveBracketState(slug, { results: {} });
    return NextResponse.json({ slug, state: saved });
  }
  if (!isValidState(body)) return NextResponse.json({ error: "invalid state" }, { status: 400 });
  const saved = await saveBracketState(slug, clearedState(body));
  return NextResponse.json({ slug, state: saved });
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) { return write(req, ctx, false); }
export async function POST(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) { return write(req, ctx, false); }
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) { return write(req, ctx, false); }
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) { return write(req, ctx, true); }
