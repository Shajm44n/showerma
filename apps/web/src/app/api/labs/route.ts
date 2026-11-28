import { summarizeLabs } from "@fiteat/core";
import { NextResponse } from "next/server";
import { getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { REPORT_TYPES, saveUpload } from "@/lib/uploads";
import { getProfile, getUserId } from "@/lib/user";

/** Upload a blood report; values are extracted and stored unconfirmed for the user to review. */
export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "Attach a PDF or photo of your report.");

  const userId = await getUserId();
  const profile = await getProfile(userId);
  const stored = await saveUpload(file, "labs", REPORT_TYPES);
  const report = await getAI().extractLabReport({ base64: stored.base64, mediaType: stored.mediaType });

  const saved = await db.labReport.create({
    data: {
      userId,
      takenOn: report.takenOn ?? null,
      labName: report.labName ?? null,
      markers: report.markers,
      filePath: stored.relPath,
    },
  });
  return NextResponse.json({
    id: saved.id,
    ...report,
    summary: profile ? summarizeLabs(report.markers, profile.sex) : null,
  });
});

/** AI calls on free models can be slow (Vercel allows up to 300 s). */
export const maxDuration = 300;
