import { z } from "zod";
import { AIError, getAI } from "@/lib/ai";
import { jsonError, route } from "@/lib/api";
import { buildUserContext } from "@/lib/context";
import { db } from "@/lib/db";
import { getUserId } from "@/lib/user";

const Body = z.object({ message: z.string().trim().min(1).max(2000) });

/** Streams the companion's reply as plain text and stores both turns. */
export const POST = route(async (req: Request) => {
  const { message } = Body.parse(await req.json());
  const userId = await getUserId();
  const ctx = await buildUserContext(userId);
  if (!ctx) return jsonError(400, "Complete your profile first.");

  await db.chatMessage.create({ data: { userId, role: "user", content: message } });
  const recent = await db.chatMessage.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20 });
  const history = recent.reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let reply = "";
      try {
        for await (const chunk of getAI().companionReply(ctx, history)) {
          reply += chunk;
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (err) {
        console.error(err);
        const msg = err instanceof AIError ? `${reply ? "\n\n" : ""}${err.message}` : "\n\n(Sorry, I couldn't finish that reply. Please try again.)";
        reply += msg;
        controller.enqueue(encoder.encode(msg));
      } finally {
        if (reply.trim()) await db.chatMessage.create({ data: { userId, role: "assistant", content: reply } });
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
});

/** Clears the user's chat history with the coach. */
export const DELETE = route(async () => {
  const userId = await getUserId();
  const { count } = await db.chatMessage.deleteMany({ where: { userId } });
  return Response.json({ deleted: count });
});

/** AI calls on free models can be slow (Vercel allows up to 300 s). */
export const maxDuration = 300;
