import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { endSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

/** Deletes the account and all its data (database rows cascade; stored files are removed too). */
export const DELETE = route(async () => {
  const userId = await getUserId();
  const [meals, labs] = await Promise.all([
    db.meal.findMany({ where: { userId, photoPath: { not: null } }, select: { photoPath: true } }),
    db.labReport.findMany({ where: { userId, filePath: { not: null } }, select: { filePath: true } }),
  ]);
  const dir = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./uploads");
  for (const rel of [...meals.map((m) => m.photoPath), ...labs.map((l) => l.filePath)]) {
    if (!rel) continue;
    const full = path.resolve(dir, rel);
    if (full.startsWith(dir + path.sep)) await unlink(full).catch(() => {});
  }
  await db.group.deleteMany({ where: { ownerId: userId } });
  await endSession();
  await db.user.delete({ where: { id: userId } });
  return NextResponse.json({ ok: true });
});
