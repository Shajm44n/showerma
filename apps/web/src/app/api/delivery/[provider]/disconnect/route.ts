import { NextResponse } from "next/server";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { isDeliveryProvider } from "@/lib/delivery/config";
import { getUserId } from "@/lib/user";

/** Forgets the stored delivery-app login (tokens and client registration). */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ provider: string }> }) => {
  const { provider } = await params;
  if (!isDeliveryProvider(provider)) return jsonError(404, "Unknown delivery app");
  const userId = await getUserId();
  await db.deliveryConnection.deleteMany({ where: { userId, provider } });
  return NextResponse.json({ ok: true });
});
