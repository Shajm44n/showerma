import { LabMarkerSchema } from "@fiteat/core";
import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const ConfirmSchema = z.object({
  markers: z.array(LabMarkerSchema),
  takenOn: z.string().nullable().optional(),
});

/** The user reviews/edits extracted values and confirms them. */
export const PUT = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const body = ConfirmSchema.parse(await req.json());
  const userId = await getUserId();
  const report = await db.labReport.findFirst({ where: { id, userId } });
  if (!report) return jsonError(404, "Report not found");
  const updated = await db.labReport.update({
    where: { id },
    data: { markers: body.markers, takenOn: body.takenOn ?? report.takenOn, confirmed: true },
  });
  return NextResponse.json({ id: updated.id, confirmed: true });
});
