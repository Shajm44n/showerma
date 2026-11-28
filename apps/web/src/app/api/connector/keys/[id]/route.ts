import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

/** Revokes a connector key; any assistant using it loses access immediately. */
export const DELETE = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const userId = await getUserId();
  await db.connectorKey.deleteMany({ where: { id, userId } });
  return NextResponse.json({ ok: true });
});
