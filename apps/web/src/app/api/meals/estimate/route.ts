import { NextResponse } from "next/server";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { IMAGE_TYPES, saveUpload } from "@/lib/uploads";
import { getUserId } from "@/lib/user";

/** Upload a meal photo and get a nutrition estimate (not logged until the user confirms). */
export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("photo");
  const hint = form.get("hint");
  if (!(file instanceof File)) return jsonError(400, "Attach a photo of your meal.");

  const userId = await getUserId();
  const stored = await saveUpload(file, "meals", IMAGE_TYPES);
  const ctx = await buildUserContext(userId);
  const estimate = await getAI().estimateMeal(
    { base64: stored.base64, mediaType: stored.mediaType },
    typeof hint === "string" && hint ? hint.slice(0, 200) : undefined,
    ctx,
  );
  return NextResponse.json({ estimate, photoPath: stored.relPath });
});

/** AI calls on free models can be slow (Vercel allows up to 300 s). */
export const maxDuration = 300;
