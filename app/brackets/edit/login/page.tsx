
import type { Metadata } from "next";
import { BracketLoginForm } from "@/components/brackets/bracket-login-form";
import { isBracketConfigured, safeBracketNext } from "@/lib/brackets/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Bracket editor — sign in",
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const destination = safeBracketNext(next ?? "/brackets/edit");
  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center px-5 py-16">
      <div className="paper-card px-6 py-10">
        <span className="label">Courtside editor</span>
        <h1 className="font-serif mt-3 text-3xl leading-none">Bracket editor</h1>
        <p className="mt-3 text-sm opacity-70">One password for courtside result entry. Public bracket stays open.</p>
        <BracketLoginForm next={destination} configured={isBracketConfigured()} />
      </div>
    </main>
  );
}
