import { z } from "zod";
import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

/** Turn usage analytics on or off for this account. Turning it off also deletes past events. */
export const PATCH = route(async (req: Request) => {
  const { enabled } = z.object({ enabled: z.boolean() }).parse(await req.json());
  const userId = await getUserId();
  await db.user.update({ where: { id: userId }, data: { analyticsOptOut: !enabled } });
  if (!enabled) await db.event.deleteMany({ where: { userId } });
  return Response.json({ enabled });
});
