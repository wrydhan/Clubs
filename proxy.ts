import { NextRequest, NextResponse } from "next/server";
import {
  machineTokenMatches,
  PORTAL_COOKIE,
  PORTAL_LOGIN_PATH,
  PORTAL_PATH,
  verifySessionToken,
} from "@/lib/portal/session";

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
