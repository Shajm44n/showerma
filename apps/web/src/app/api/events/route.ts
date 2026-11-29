import { z } from "zod";
import { route } from "@/lib/api";
import { currentUserId } from "@/lib/auth";
import { EVENT_NAME, track } from "@/lib/track";

const Body = z.object({
  name: z.string().regex(EVENT_NAME),
  path: z.string().max(200).regex(/^\/[^?#]*$/).optional(),
  props: z.record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean()])).optional(),
});

/** Page views and in-app actions from the browser (no query strings, small props only). */
export const POST = route(async (req: Request) => {
  const userId = await currentUserId();
  if (!userId) return new Response(null, { status: 204 });
  const body = Body.parse(JSON.parse((await req.text()) || "{}"));
  track(userId, body.name, body.props ?? {}, body.path ?? null);
  return new Response(null, { status: 204 });
});
