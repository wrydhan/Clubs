import { NextRequest, NextResponse } from "next/server";
import {
  machineTokenMatches,
  PORTAL_COOKIE,
  PORTAL_LOGIN_PATH,
  PORTAL_PATH,
  verifySessionToken,
} from "@/lib/portal/session";
import {
  BRACKET_COOKIE,
  BRACKET_LOGIN_PATH,
  verifyBracketSession,
} from "@/lib/brackets/auth";

export const config = {
  matcher: [
    "/",
    "/brackets",
    "/brackets/:path*",
    "/portal",
    "/portal/:path*",
    "/api/brackets",
    "/api/brackets/:path*",
  ],
};

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("host") || "";
  const isBracketHost = host.startsWith("brackets.clubs.f.inc");
  const isEditHost = host.startsWith("edit.brackets.clubs.f.inc");

  // Bracket editor gate — must run before host rewrites so the edit
  // subdomain can never serve the editor unauthenticated after a rewrite.
  const isEditRoute = pathname === "/brackets/edit" || pathname.startsWith("/brackets/edit/");
  const isApiWrite =
    pathname.startsWith("/api/brackets/") &&
    request.method !== "GET" &&
    request.method !== "HEAD";
  if (isEditRoute || isApiWrite || isEditHost) {
    if (pathname === BRACKET_LOGIN_PATH || pathname.startsWith(`${BRACKET_LOGIN_PATH}/`)) {
      return NextResponse.next();
    }
    const token = request.cookies.get(BRACKET_COOKIE)?.value;
    if (await verifyBracketSession(token)) {
      // Fall through to host rewrites below (edit host "/" -> /brackets/edit).
    } else if (isApiWrite) {
      return new NextResponse("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
    } else {
      const login = request.nextUrl.clone();
      login.pathname = BRACKET_LOGIN_PATH;
      login.search = "";
      const next = isEditHost && (pathname === "/" || pathname === "/brackets") ? "/brackets/edit" : pathname;
      login.searchParams.set("next", `${next}${search}`);
      const response = NextResponse.redirect(login);
      if (token) response.cookies.delete({ name: BRACKET_COOKIE, path: "/" });
      return response;
    }
  }

  // Host rewrites for subdomains (path routes stay reachable).
  if (isBracketHost && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/brackets";
    return NextResponse.rewrite(url);
  }
  if (isEditHost && (pathname === "/" || pathname === "/brackets")) {
    const url = request.nextUrl.clone();
    url.pathname = "/brackets/edit";
    return NextResponse.rewrite(url);
  }

  // Portal gate (unchanged).
  if (pathname === PORTAL_LOGIN_PATH || pathname.startsWith(`${PORTAL_LOGIN_PATH}/`)) {
    return NextResponse.next();
  }
  if (pathname.startsWith(`${PORTAL_PATH}/api/`)) {
    if (await machineTokenMatches(request.headers.get("authorization"))) {
      return NextResponse.next();
    }
  }
  if (pathname === PORTAL_PATH || pathname.startsWith(`${PORTAL_PATH}/`)) {
    const token = request.cookies.get(PORTAL_COOKIE)?.value;
    if (await verifySessionToken(token)) return NextResponse.next();
    const login = request.nextUrl.clone();
    login.pathname = PORTAL_LOGIN_PATH;
    login.search = "";
    login.searchParams.set("next", `${pathname}${search}`);
    const response = NextResponse.redirect(login);
    if (token) response.cookies.delete({ name: PORTAL_COOKIE, path: "/portal" });
    return response;
  }


  return NextResponse.next();
}
