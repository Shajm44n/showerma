import { NextResponse } from "next/server";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { trackText } from "@/lib/track";
import { IMAGE_TYPES, saveUpload } from "@/lib/uploads";
import { getUserId } from "@/lib/user";

/**
 * Get a nutrition estimate for a meal from a photo (camera or gallery) and/or a text
 * description. Nothing is logged until the user confirms.
 */
export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("photo");
  const rawHint = form.get("hint");
  const hint = typeof rawHint === "string" && rawHint.trim() ? rawHint.trim().slice(0, 800) : undefined;
  const hasPhoto = file instanceof File && file.size > 0;
  if (!hasPhoto && !hint) return jsonError(400, "Add a photo or describe what you ate.");

  const userId = await getUserId();
  const stored = hasPhoto ? await saveUpload(file, "meals", IMAGE_TYPES) : null;
  trackText(userId, hasPhoto ? "meal.photo_note" : "meal.describe", hint);
  const ctx = await buildUserContext(userId);
  const estimate = await getAI().estimateMeal(
    stored ? { base64: stored.base64, mediaType: stored.mediaType } : null,
    hint,
    ctx,
  );
  return NextResponse.json({ estimate, photoPath: stored?.relPath ?? null });
});

/** AI calls on free models can be slow (Vercel allows up to 300 s). */
export const maxDuration = 300;
