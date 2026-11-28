import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { PASSCODE_COOKIE, passcodeToken } from "@/lib/passcode";

const Body = z.object({ passcode: z.string().max(200) });

export const POST = route(async (req: Request) => {
  const expected = process.env.APP_PASSCODE;
  if (!expected) return NextResponse.json({ ok: true });
  const { passcode } = Body.parse(await req.json());
  if (passcode !== expected) {
    await new Promise((r) => setTimeout(r, 500)); // slow down guessing
    return jsonError(401, "Wrong passcode.");
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PASSCODE_COOKIE, await passcodeToken(expected), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
});
