import { pantryKey } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const Body = z.object({ name: z.string().trim().min(1).max(120), have: z.boolean() });

/** Mark an item as "already have at home" (left off the shopping list) or not. */
export const POST = route(async (req: Request) => {
  const { name, have } = Body.parse(await req.json());
  const userId = await getUserId();
  const key = pantryKey(name);
  if (have) await db.pantryItem.upsert({ where: { userId_name: { userId, name: key } }, create: { userId, name: key }, update: {} });
  else await db.pantryItem.deleteMany({ where: { userId, name: key } });
  return NextResponse.json({ ok: true });
});
