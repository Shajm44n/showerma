import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { originOf } from "@/lib/oauth";
import { newToken } from "@/lib/tokens";
import { getUserId } from "@/lib/user";

const DAYS = 14;

/** Creates a read-only link to the doctor summary, valid for 14 days. */
export const POST = route(async (req: Request) => {
  const userId = await getUserId();
  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 24 * 3600 * 1000);
  await db.doctorShare.create({ data: { userId, tokenHash: hash, expiresAt } });
  return NextResponse.json({ url: `${originOf(req)}/r/${token}`, expiresAt });
});

/** Revokes every shared link. */
export const DELETE = route(async () => {
  const userId = await getUserId();
  const { count } = await db.doctorShare.deleteMany({ where: { userId } });
  return NextResponse.json({ revoked: count });
});
