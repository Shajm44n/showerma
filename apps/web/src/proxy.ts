import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "fiteat_session";

/** Public pages and endpoints that work without logging in. */
const PUBLIC = ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/privacy", "/delete-account"];
/** Read-only doctor report links carry their own token. */
const PUBLIC_PREFIXES = ["/r/"];

/**
 * Sends visitors without a session cookie to the login page (or 401 for API calls).
 * The cookie is fully validated against the database in route handlers and pages.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p)) || request.cookies.get(SESSION_COOKIE)?.value) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  const url = new URL("/login", request.url);
  url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except auth APIs, the MCP endpoint (it uses connector keys), Next.js assets, icons and the
  // install files (manifest, service worker, offline page), which must load before login.
  // OAuth discovery/registration/token endpoints are public; /oauth/authorize needs a login.
  matcher: ["/((?!api/auth|api/mcp|api/oauth/register|api/oauth/token|\\.well-known|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|offline.html|icons/).*)"],
};
