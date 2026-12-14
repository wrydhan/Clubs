
"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signIn, type LoginState } from "@/app/brackets/edit/login/actions";

const initial: LoginState = { error: null };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="pill-btn w-full" disabled={pending} aria-busy={pending}>
      {pending ? "Checking…" : "Unlock editor"}
    </button>
  );
}

export function BracketLoginForm({ next, configured }: { next: string; configured: boolean }) {
  const [state, formAction] = useActionState(signIn, initial);
  return (
    <form action={formAction} className="mt-6">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="password" className="label block">Editor password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus
        disabled={!configured} placeholder="••••••••••" className="paper-field mt-2" />
      {state.error ? (
        <p role="alert" className="mt-3 border-l-2 border-ink/60 bg-ink/5 px-3 py-2 text-[13px]">{state.error}</p>
      ) : null}
      <div className="mt-5"><Submit /></div>
    </form>
  );
}
