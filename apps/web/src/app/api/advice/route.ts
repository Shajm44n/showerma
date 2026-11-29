import { allowanceFor, MealSlot, rankAdvice } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAI } from "@/lib/ai";
import type { FileInput } from "@/lib/ai/types";
import { jsonError, route } from "@/lib/api";
import { buildUserContext, nextMealSlot } from "@/lib/context";
import { IMAGE_TYPES } from "@/lib/uploads";
import { trackText } from "@/lib/track";
import { getUserId } from "@/lib/user";

const MAX_IMAGES = 4;
/** Photos are shrunk on the phone first; this is a safety limit per photo. */
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

/**
 * "Help me pick": photos of a menu, food, a buffet or delivery-app screenshots → each dish
 * rated for this meal's share, labs and allergies, with one pick. Photos are not stored.
 */
export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return jsonError(400, "Add at least one photo of the menu or food.");
  if (files.length > MAX_IMAGES) return jsonError(400, `Up to ${MAX_IMAGES} photos at a time.`);
  for (const f of files) {
    if (!(IMAGE_TYPES as readonly string[]).includes(f.type)) return jsonError(400, "Please use photos or screenshots (JPG, PNG or WebP).");
    if (f.size > MAX_IMAGE_BYTES) return jsonError(400, "That photo is too large. Try a screenshot or a smaller photo.");
  }
  const question = z.string().trim().max(300).optional().parse(form.get("question") || undefined);

  const userId = await getUserId();
  trackText(userId, "ask.pick", question);
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");
  const slotParsed = MealSlot.safeParse(form.get("slot"));
  const slot = slotParsed.success ? slotParsed.data : nextMealSlot(ctx);

  const images: FileInput[] = await Promise.all(
    files.map(async (f) => ({ base64: Buffer.from(await f.arrayBuffer()).toString("base64"), mediaType: f.type as FileInput["mediaType"] })),
  );
  const advice = await getAI().adviseFromImages(ctx, images, { slot, question });
  const share = allowanceFor(ctx.allowances, slot);
  return NextResponse.json({
    slot,
    share: { calories: share.calories, budget: share.budget, currency: ctx.profile.currency },
    seen: advice.seen,
    pick: advice.pick,
    notes: advice.notes,
    options: rankAdvice(advice.options, share, ctx.profile.allergies),
  });
});

export const maxDuration = 300;
