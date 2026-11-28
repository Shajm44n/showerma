import { NextResponse } from "next/server";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { IMAGE_TYPES, saveUpload } from "@/lib/uploads";
import { getUserId } from "@/lib/user";

/**
 * Add or replace the photo of a meal that's already logged (e.g. logged by voice).
 * With reestimate=1 the AI also re-estimates the meal from the photo + current items, and the
 * estimate is returned for the user to review; nothing else is changed until they save.
 */
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const userId = await getUserId();
  const meal = await db.meal.findFirst({ where: { id, userId } });
  if (!meal) return jsonError(404, "Meal not found.");
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return jsonError(400, "Choose a photo.");
  const stored = await saveUpload(file, "meals", IMAGE_TYPES);
  if (stored.relPath) await db.meal.update({ where: { id }, data: { photoPath: stored.relPath } });

  let estimate = null;
  if (form.get("reestimate") === "1") {
    const ctx = await buildUserContext(userId);
    estimate = await getAI().estimateMeal({ base64: stored.base64, mediaType: stored.mediaType }, `Logged as: ${meal.title}`, ctx);
  }
  return NextResponse.json({ photoPath: stored.relPath, stored: Boolean(stored.relPath), estimate });
});

export const maxDuration = 300;
