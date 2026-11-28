import type { Viewport } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { BottomTabs, Nav } from "@/components/Nav";
import { getAI } from "@/lib/ai";
import { currentUserId } from "@/lib/auth";
import { strings, type MsgKey } from "@/lib/i18n";
import { getProfile } from "@/lib/user";

const NAV_KEYS: MsgKey[] = ["nav.today", "nav.plan", "nav.log", "nav.progress", "nav.coach", "nav.cook", "nav.order", "nav.health", "nav.family", "nav.groups", "nav.connect", "nav.profile"];

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#188548",
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ai = getAI().name;
  const userId = await currentUserId();
  const lang = userId ? (await getProfile(userId))?.language : undefined;
  const labels = strings(lang, NAV_KEYS);
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4" lang={lang === "ml" ? "ml" : "en"}>
      <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50/95 px-4 py-2 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-4">
        <Link href="/dashboard" className="text-xl font-bold text-brand-700">
          FitEat
        </Link>
        <Nav labels={labels} />
      </header>
      {ai === "mock" && (
        <div className="mt-3 rounded-xl bg-amber-50 px-4 py-2 text-xs text-amber-800 sm:mt-0 sm:mb-4">
          Demo mode: AI features return sample data. Set <code>OPENROUTER_API_KEY</code> to use free OpenRouter models.
        </div>
      )}
      <main className="flex-1 pt-4 pb-28 sm:pt-0 sm:pb-10">{children}</main>
      <footer className="mb-20 border-t border-stone-200 py-4 sm:mb-0">
        <Disclaimer />
      </footer>
      <BottomTabs labels={labels} />
    </div>
  );
}
