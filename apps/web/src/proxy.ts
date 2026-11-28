import { NextResponse, type NextRequest } from "next/server";
import { PASSCODE_COOKIE, passcodeToken } from "./lib/passcode";

/** When APP_PASSCODE is set, every page and API route requires the passcode cookie. */
export async function proxy(request: NextRequest) {
  const passcode = process.env.APP_PASSCODE;
  if (!passcode) return NextResponse.next();

  const cookie = request.cookies.get(PASSCODE_COOKIE)?.value;
  if (cookie && cookie === (await passcodeToken(passcode))) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Enter the passcode first." }, { status: 401 });
  }
  const url = new URL("/unlock", request.url);
  url.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except the unlock page/API, Next.js assets and the favicon.
  // api/mcp authenticates with its own connector key.
  matcher: ["/((?!unlock|api/unlock|api/mcp|_next/static|_next/image|favicon.ico).*)"],
};
