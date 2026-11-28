import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const MAX_MEMBERS = 50;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), name: z.string().trim().min(2).max(40) }),
  z.object({ action: z.literal("join"), code: z.string().trim().toUpperCase().length(6) }),
]);

/** Create a group (office, family, residents' association) or join one with its 6-letter code. */
export const POST = route(async (req: Request) => {
  const body = Body.parse(await req.json());
  const userId = await getUserId();
  if (body.action === "create") {
    const group = await db.group.create({ data: { name: body.name, code: code(), ownerId: userId, members: { create: { userId } } } });
    return NextResponse.json(group);
  }
  const group = await db.group.findUnique({ where: { code: body.code }, include: { _count: { select: { members: true } } } });
  if (!group) return jsonError(404, "No group with that code.");
  if (group._count.members >= MAX_MEMBERS) return jsonError(400, `This group is full (${MAX_MEMBERS} people).`);
  await db.groupMember.upsert({ where: { groupId_userId: { groupId: group.id, userId } }, create: { groupId: group.id, userId }, update: {} });
  return NextResponse.json(group);
});

/** Leave a group; when the owner leaves, the group is deleted. */
export const DELETE = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const userId = await getUserId();
  const group = await db.group.findUnique({ where: { id } });
  if (!group) return NextResponse.json({ ok: true });
  if (group.ownerId === userId) await db.group.delete({ where: { id } });
  else await db.groupMember.deleteMany({ where: { groupId: id, userId } });
  return NextResponse.json({ ok: true });
});
