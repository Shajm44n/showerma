import type { Viewport } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { BottomTabs, Nav } from "@/components/Nav";
import { currentUserId } from "@/lib/auth";
import { strings, type MsgKey } from "@/lib/i18n";
import { getProfile } from "@/lib/user";
import { LogoMark } from "@/components/Icons";
import { AccountMenu } from "@/components/AccountMenu";
import { UsageTracker } from "@/components/UsageTracker";

const NAV_KEYS: MsgKey[] = ["nav.today", "nav.plan", "nav.log", "nav.progress", "nav.coach", "nav.cook", "nav.calendar", "nav.order", "nav.health", "nav.family", "nav.groups", "nav.connect", "nav.profile", "nav.account", "nav.logout", "nav.privacy"];

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#039855",
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await currentUserId();
  const lang = userId ? (await getProfile(userId))?.language : undefined;
  const labels = strings(lang, NAV_KEYS);
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4" lang={lang === "ml" ? "ml" : "en"}>
      <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-stone-200/70 bg-[#f7f8f6]/90 px-4 py-2 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-4">
        <Link href="/dashboard" className="flex items-center gap-1.5 text-xl font-extrabold tracking-tight">
          <LogoMark size={28} />
          <span className="text-stone-900">FitEat</span>
        </Link>
        <div className="flex items-center gap-1">
          <Nav labels={labels} />
          {userId && <AccountMenu labels={labels} />}
        </div>
      </header>
      <main className="flex-1 pt-4 pb-28 sm:pt-0 sm:pb-10">{children}</main>
      <footer className="mb-24 border-t border-stone-200 py-4 sm:mb-0">
        <Disclaimer />
      </footer>
      <BottomTabs labels={labels} />
      {userId && <UsageTracker />}
    </div>
  );
}
