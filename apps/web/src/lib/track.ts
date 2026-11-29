import { after } from "next/server";
import { currentUserId } from "./auth";
import { db } from "./db";

/**
 * Product usage analytics, read in the separate FitEat Admin app. Events are written after the
 * response is sent, never slow a request down, never throw, and are skipped for users who
 * turned analytics off. Text is cut to 500 characters with emails and phone numbers removed.
 */

type Props = Record<string, string | number | boolean | null | undefined>;

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
// 10+ digits, optionally with spaces, dashes or a leading +: phone numbers, not calories or prices.
const PHONE = /\+?\d(?:[\s-]?\d){9,13}/g;

export const redact = (text: string) => text.replace(EMAIL, "[email]").replace(PHONE, "[phone]");

export const EVENT_NAME = /^[a-z][a-z_]{1,30}(\.[a-z_]{2,30}){0,2}$/;

const enabled = () => process.env.FITEAT_ANALYTICS !== "off";

function clean(props: Props): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(props).slice(0, 12)) {
    if (v === undefined) continue;
    out[k.slice(0, 40)] = typeof v === "string" ? redact(v).slice(0, 500) : v;
  }
  return out;
}

async function write(userId: string | null, name: string, path: string | null, props: Props) {
  try {
    if (userId) {
      const u = await db.user.findUnique({ where: { id: userId }, select: { analyticsOptOut: true } });
      if (!u || u.analyticsOptOut) return;
    }
    await db.event.create({ data: { userId, name, path: path?.slice(0, 200) ?? null, props: clean(props) } });
  } catch (err) {
    console.error("analytics: could not record event", (err as Error).message);
  }
}

/** Record an event for a known user (or null), after the response. */
export function track(userId: string | null, name: string, props: Props = {}, path: string | null = null) {
  if (!enabled()) return;
  after(() => write(userId, name, path, props));
}

/** Something the user typed into a feature (a meal description, a question...). */
export function trackText(userId: string | null, feature: string, text: string | undefined | null) {
  if (text && text.trim()) track(userId, "text", { feature, text: text.trim() });
}

/** "/api/meals/cm3x9..." → "/api/meals/:id" so routes group together. */
export function routeKey(url: string): string {
  const { pathname } = new URL(url, "http://x");
  return pathname
    .split("/")
    .map((seg) => (/^[a-z0-9]{20,}$/i.test(seg) || /^\d+$/.test(seg) ? ":id" : seg))
    .join("/")
    .slice(0, 120);
}

const SKIP = [/^\/api\/events/, /^\/api\/uploads\//];

/** Called by route() for every API request: which feature, whether it worked, how long it took. */
export function trackApi(req: Request, status: number, ms: number) {
  if (!enabled()) return;
  const path = routeKey(req.url);
  if (SKIP.some((r) => r.test(path))) return;
  const method = req.method;
  after(async () => {
    const userId = await currentUserId().catch(() => null);
    await write(userId, "api", `${method} ${path}`, { status, ms });
  });
}
