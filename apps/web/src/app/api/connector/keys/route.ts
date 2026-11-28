import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/lib/api";
import { createConnectorKey } from "@/lib/connector/keys";
import { getUserId } from "@/lib/user";

const Body = z.object({ label: z.string().max(60).default("Claude") });

/** Creates a connector key. The plain key is returned only in this response. */
export const POST = route(async (req: Request) => {
  const { label } = Body.parse(await req.json().catch(() => ({})));
  const userId = await getUserId();
  const { id, key } = await createConnectorKey(userId, label);
  return NextResponse.json({ id, key });
});
