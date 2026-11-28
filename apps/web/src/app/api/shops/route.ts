import { SHOP_KINDS, whatsappNumber, type ShopKind } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const MAX_SHOPS = 5;
const Body = z.object({
  name: z.string().trim().min(1).max(60),
  phone: z.string().trim().min(6).max(20),
  kind: z.enum(Object.keys(SHOP_KINDS) as [ShopKind, ...ShopKind[]]),
});

/** Save one of the user's own local shops (for sending the list on WhatsApp). */
export const POST = route(async (req: Request) => {
  const { name, phone, kind } = Body.parse(await req.json());
  if (!whatsappNumber(phone)) return jsonError(400, "Enter the shop's WhatsApp number, e.g. 98470 12345.");
  const userId = await getUserId();
  if ((await db.shop.count({ where: { userId } })) >= MAX_SHOPS) return jsonError(400, `You can save up to ${MAX_SHOPS} shops.`);
  const shop = await db.shop.create({ data: { userId, name, phone, kind } });
  return NextResponse.json(shop);
});

export const DELETE = route(async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const userId = await getUserId();
  await db.shop.deleteMany({ where: { id, userId } });
  return NextResponse.json({ ok: true });
});
