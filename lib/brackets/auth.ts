const TOKEN_VERSION = "v1";
const encoder = new TextEncoder();
export const BRACKET_COOKIE = "fi_clubs_brackets_edit";
export const BRACKET_EDIT_PATH = "/brackets/edit";
export const BRACKET_LOGIN_PATH = "/brackets/edit/login";
export const BRACKET_SESSION_TTL = 60 * 60 * 12;

export function bracketPassword(): string | null {
  const v = process.env.BRACKET_EDIT_PASSWORD?.trim() || process.env.CLUBS_PORTAL_PASSWORD?.trim();
  return v ? v : null;
}
export function isBracketConfigured(): boolean { return bracketPassword() !== null; }
async function key(pw: string, usage: KeyUsage[]) {
  const d = await crypto.subtle.digest("SHA-256", encoder.encode(`finc-clubs-brackets:${TOKEN_VERSION}:${pw}`));
  return crypto.subtle.importKey("raw", d, { name: "HMAC", hash: "SHA-256" }, false, usage);
}
function toB64(b: ArrayBuffer) {
  let s = ""; for (const byte of new Uint8Array(b)) s += String.fromCharCode(byte);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64(v: string): Uint8Array | null {
  try {
    const p = v.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(v.length / 4) * 4, "=");
    const bin = atob(p); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch { return null; }
}
export async function bracketPasswordMatches(input: string): Promise<boolean> {
  const pw = bracketPassword(); if (!pw) return false;
  const [l, r] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(input)),
    crypto.subtle.digest("SHA-256", encoder.encode(pw)),
  ]);
  const a = new Uint8Array(l), b = new Uint8Array(r); let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
export async function createBracketSession(now = Date.now()): Promise<string | null> {
  const pw = bracketPassword(); if (!pw) return null;
  const exp = now + BRACKET_SESSION_TTL * 1000;
  const payload = `${TOKEN_VERSION}.${exp}`;
  const sig = await crypto.subtle.sign("HMAC", await key(pw, ["sign"]), encoder.encode(payload));
  return `${payload}.${toB64(sig)}`;
}
export async function verifyBracketSession(token: string | undefined, now = Date.now()): Promise<boolean> {
  const pw = bracketPassword(); if (!pw || !token) return false;
  const parts = token.split("."); if (parts.length !== 3) return false;
  const [ver, rawExp, rawSig] = parts; if (ver !== TOKEN_VERSION) return false;
  const exp = Number(rawExp); if (!Number.isFinite(exp) || exp <= now) return false;
  const sig = fromB64(rawSig); if (!sig) return false;
  try { return await crypto.subtle.verify("HMAC", await key(pw, ["verify"]), sig as unknown as ArrayBuffer, encoder.encode(`${ver}.${rawExp}`)); }
  catch { return false; }
}
export function safeBracketNext(v: FormDataEntryValue | string | null | undefined): string {
  const raw = typeof v === "string" ? v.trim() : "";
  if (raw === BRACKET_EDIT_PATH || raw.startsWith(`${BRACKET_EDIT_PATH}/`)) return raw;
  return BRACKET_EDIT_PATH;
}
