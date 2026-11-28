import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { handleOAuthCallback } from "@/lib/delivery/callback";
import { isDeliveryProvider } from "@/lib/delivery/config";
import { getUserId } from "@/lib/user";

/**
 * Swiggy's whitelisted local redirect URI is `http://localhost/callback`, so every Swiggy login
 * (Food and Instamart) returns here. The OAuth state saved at login tells us which one it was.
 */
export const GET = route(async (req: Request) => {
  const state = new URL(req.url).searchParams.get("state");
  const userId = await getUserId();
  const row = state ? await db.deliveryConnection.findFirst({ where: { userId, state }, select: { provider: true } }) : null;
  const provider = row && isDeliveryProvider(row.provider) ? row.provider : "swiggy";
  return handleOAuthCallback(req, provider);
});
