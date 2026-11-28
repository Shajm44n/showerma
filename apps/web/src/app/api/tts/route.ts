import { z } from "zod";
import { jsonError, route } from "@/lib/api";
import { premiumVoiceEnabled } from "@/lib/tts";
import { getUserId } from "@/lib/user";

const Body = z.object({ text: z.string().trim().min(1).max(1500), lang: z.enum(["en", "ml"]) });


/**
 * Text-to-speech for the coach's replies via ElevenLabs (https://elevenlabs.io/docs/api-reference/text-to-speech/convert).
 * Optional: without a key, the app uses the best natural voice on the user's phone instead.
 */
export const POST = route(async (req: Request) => {
  await getUserId();
  if (!premiumVoiceEnabled()) return jsonError(501, "Premium voice isn't set up.");
  const { text } = Body.parse(await req.json());
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(process.env.ELEVENLABS_VOICE_ID!)}`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: process.env.ELEVENLABS_MODEL_ID ?? "eleven_multilingual_v2",
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35 },
    }),
  });
  if (!res.ok || !res.body) {
    console.error(`[tts] ElevenLabs ${res.status}: ${await res.text().catch(() => "")}`);
    return jsonError(502, "Voice service failed.");
  }
  return new Response(res.body, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
});
