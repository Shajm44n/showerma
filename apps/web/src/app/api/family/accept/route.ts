import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { hashToken } from "@/lib/tokens";
import { getUserId } from "@/lib/user";

const Body = z.object({ token: z.string().min(10) });

export const POST = route(async (req: Request) => {
  const { token } = Body.parse(await req.json());
  const userId = await getUserId();
  const link = await db.familyLink.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!link || link.status !== "pending") return jsonError(400, "This invite link is not valid or was already used.");
  if (link.userId === userId) return jsonError(400, "This is your own invite. Send the link to your family member.");
  await db.familyLink.update({ where: { id: link.id }, data: { carerId: userId, status: "active" } });
  return NextResponse.json({ ok: true });
});
