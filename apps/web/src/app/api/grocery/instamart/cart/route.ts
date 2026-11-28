import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { EXCLUDED_PRODUCT, mergeCart } from "@/lib/delivery/instamart-adapter";
import { DeliveryNotConnectedError, INSTAMART_APP_URL, InstamartAdapterError, openInstamart } from "@/lib/delivery/instamart";
import { getUserId } from "@/lib/user";

const Body = z.object({
  addressId: z.string().max(100).optional(),
  /** The user ticked "I'll review and pay in the Instamart app". */
  confirmed: z.literal(true),
  lines: z
    .array(z.object({ id: z.string().min(1).max(100), name: z.string().min(1).max(200), quantity: z.number().int().min(1).max(10), price: z.number().min(0) }))
    .min(1)
    .max(40),
});

/** Optional safety cap on what FitEat adds in one go (Instamart also has its own cart limit). */
const cartLimit = () => (process.env.INSTAMART_CART_LIMIT ? Number(process.env.INSTAMART_CART_LIMIT) : null);

/**
 * Adds the reviewed products to the user's Instamart cart. update_cart replaces the whole cart,
 * so FitEat reads the cart first and sends old + new lines. FitEat never checks out: the user
 * places the (cash on delivery) order in the Instamart app.
 */
export const POST = route(async (req: Request) => {
  const { addressId, lines } = Body.parse(await req.json());
  if (lines.some((l) => EXCLUDED_PRODUCT.test(l.name))) return jsonError(400, "That product can't be added from FitEat.");
  const total = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const limit = cartLimit();
  if (limit !== null && total > limit) return jsonError(400, `That's more than ₹${limit} in one go. Remove a few items or order the rest in the Instamart app.`);

  const userId = await getUserId();
  let im;
  try {
    im = await openInstamart(userId, new URL(req.url).origin);
  } catch (err) {
    if (err instanceof DeliveryNotConnectedError || err instanceof InstamartAdapterError) return jsonError(400, err.message);
    throw err;
  }
  try {
    const before = await im.cart(addressId);
    await im.setCart(mergeCart(before, lines.map((l) => ({ id: l.id, quantity: l.quantity }))), addressId);
    const after = await im.cart(addressId);
    const missing = lines.filter((l) => !after.some((a) => a.id === l.id));
    await db.cartAction.create({ data: { userId, provider: "instamart", lines, total } });
    return NextResponse.json({ added: lines.length - missing.length, missing: missing.map((m) => m.name), cartItems: after.length, total, openUrl: INSTAMART_APP_URL });
  } catch (err) {
    if (err instanceof InstamartAdapterError) return jsonError(502, err.message);
    throw err;
  } finally {
    await im.close();
  }
});
