import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api";
import { markBadgesSeen } from "@/lib/progress";
import { getUserId } from "@/lib/user";

const Body = z.object({ ids: z.array(z.string().max(40)).max(50) });

export const POST = route(async (req: Request) => {
  const { ids } = Body.parse(await req.json());
  await markBadgesSeen(await getUserId(), ids);
  return NextResponse.json({ ok: true });
});
