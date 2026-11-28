import { storeQuery } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { allergenHits, EXCLUDED_PRODUCT, type Product } from "@/lib/delivery/instamart-adapter";
import { DeliveryNotConnectedError, InstamartAdapterError, mapLimit, openInstamart } from "@/lib/delivery/instamart";
import { loadGrocery, saveGrocery } from "@/lib/grocery";
import { getUserId } from "@/lib/user";

const Body = z.object({ addressId: z.string().max(100).optional() });
const MAX_ITEMS = 30;
const MAX_CANDIDATES = 6;

/**
 * Searches Instamart for each item still to buy, lets the AI pick the best product and pack
 * count from the real results, and returns everything for the user to review. Nothing is
 * added to the cart here.
 */
export const POST = route(async (req: Request) => {
  const { addressId } = Body.parse(await req.json().catch(() => ({})));
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");
  const grocery = await loadGrocery(userId);
  if (!grocery) return jsonError(400, "Make your grocery list first.");
  const items = grocery.buy.slice(0, MAX_ITEMS);

  let im;
  try {
    im = await openInstamart(userId, new URL(req.url).origin);
  } catch (err) {
    if (err instanceof DeliveryNotConnectedError || err instanceof InstamartAdapterError) return jsonError(400, err.message);
    throw err;
  }
  try {
    const results = await mapLimit(items, 4, async (i) => {
      try {
        const found = await im.search(storeQuery(i.name), addressId);
        return found.filter((p) => p.inStock && !EXCLUDED_PRODUCT.test(p.name)).slice(0, MAX_CANDIDATES);
      } catch (err) {
        if (err instanceof InstamartAdapterError) throw err;
        return [] as Product[];
      }
    });
    const input = items.map((i, n) => ({
      item: i.name,
      quantity: i.quantity,
      candidates: results[n]!.map((p) => ({ id: p.id, name: p.name, pack: p.pack, price: p.price })),
    }));
    const withCandidates = input.filter((x) => x.candidates.length > 0);
    const choices = withCandidates.length ? await getAI().chooseGroceryProducts(ctx, withCandidates) : [];

    const matches = input.map((x) => {
      const c = choices.find((ch) => ch.item === x.item);
      const valid = c?.productId && x.candidates.some((p) => p.id === c.productId) ? c : null;
      const allergens = x.candidates.flatMap((p) => allergenHits(p.name, ctx.profile.allergies).map(() => p.id));
      return {
        item: x.item,
        quantity: x.quantity,
        candidates: x.candidates,
        productId: valid?.productId && !allergens.includes(valid.productId) ? valid.productId : null,
        count: Math.min(10, Math.max(1, Math.round(valid?.count ?? 1))),
        reason:
          valid?.productId && allergens.includes(valid.productId)
            ? "The closest product mentions one of your allergies, so it was skipped. Pick another or skip."
            : (valid?.reason ?? (x.candidates.length ? "No good match; pick one or skip" : "Not found on Instamart near you")),
        allergenIds: allergens,
      };
    });

    // Remember real prices on the grocery list (as the Claude route does).
    const list = { ...grocery.list, items: grocery.list.items.map((i) => ({ ...i })) };
    for (const m of matches) {
      const p = m.candidates.find((c) => c.id === m.productId);
      const idx = list.items.findIndex((i) => i.name === m.item);
      if (p && idx >= 0) list.items[idx] = { ...list.items[idx]!, found: { product: `${p.name}${p.pack ? ` ${p.pack}` : ""} × ${m.count}`, price: p.price * m.count, source: "Swiggy Instamart", url: null } };
    }
    await saveGrocery(grocery.planId, list);

    return NextResponse.json({ matches, skipped: grocery.buy.length - items.length });
  } catch (err) {
    if (err instanceof InstamartAdapterError) return jsonError(502, err.message);
    throw err;
  } finally {
    await im.close();
  }
});

export const maxDuration = 300;
