
"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  BRACKET_COOKIE, BRACKET_LOGIN_PATH, BRACKET_SESSION_TTL,
  bracketPasswordMatches, createBracketSession, isBracketConfigured, safeBracketNext,
} from "@/lib/brackets/auth";

export type LoginState = { error: string | null };
const NOT_CONFIGURED = "Editor password not set. Add BRACKET_EDIT_PASSWORD (or CLUBS_PORTAL_PASSWORD) and redeploy.";

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isBracketConfigured()) return { error: NOT_CONFIGURED };
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: "Enter the editor password." };
  if (!(await bracketPasswordMatches(password))) {
    await new Promise((r) => setTimeout(r, 600));
    return { error: "That password is not right." };
  }
  const token = await createBracketSession();
  if (!token) return { error: NOT_CONFIGURED };
  const jar = await cookies();
  jar.set(BRACKET_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: BRACKET_SESSION_TTL,
  });
  redirect(safeBracketNext(formData.get("next")));
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  jar.delete({ name: BRACKET_COOKIE, path: "/" });
  redirect(BRACKET_LOGIN_PATH);
}
