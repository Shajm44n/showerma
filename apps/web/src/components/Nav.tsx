"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MsgKey } from "@/lib/i18n";
import { BagIcon, CalendarIcon, CameraIcon, ChatIcon, FamilyIcon, HeartIcon, HomeIcon, PlugIcon, TrophyIcon, UserIcon, UsersIcon } from "./Icons";

export type NavLabels = Partial<Record<MsgKey, string>>;

/** Main destinations: bottom tab bar on phones, top bar on larger screens. */
const TABS = [
  { href: "/dashboard", key: "nav.today", Icon: HomeIcon },
  { href: "/plan", key: "nav.plan", Icon: CalendarIcon },
  { href: "/meals", key: "nav.log", Icon: CameraIcon, primary: true },
  { href: "/progress", key: "nav.progress", Icon: TrophyIcon },
  { href: "/companion", key: "nav.coach", Icon: ChatIcon },
] as const;
/** Shown as icons in the phone header (`phone`) and as text links on larger screens. */
const SECONDARY = [
  { href: "/recipes", key: "nav.cook", Icon: CalendarIcon, phone: false },
  { href: "/calendar", key: "nav.calendar", Icon: CalendarIcon, phone: false },
  { href: "/delivery", key: "nav.order", Icon: BagIcon, phone: true },
  { href: "/health", key: "nav.health", Icon: HeartIcon, phone: true },
  { href: "/family", key: "nav.family", Icon: FamilyIcon, phone: true },
  { href: "/groups", key: "nav.groups", Icon: UsersIcon, phone: false },
  { href: "/connect", key: "nav.connect", Icon: PlugIcon, phone: false },
  { href: "/onboarding", key: "nav.profile", Icon: UserIcon, phone: false },
] as const;

export function Nav({ labels = {} }: { labels?: NavLabels }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      {/* Desktop / tablet */}
      <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
        {[...TABS, ...SECONDARY.filter((l) => l.href !== "/onboarding")].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${
              active(l.href) ? "bg-brand-100 font-medium text-brand-700" : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {labels[l.key] ?? l.key}
          </Link>
        ))}
      </nav>

      {/* Phone: secondary links in the header */}
      <div className="flex items-center gap-1 sm:hidden">
        {SECONDARY.filter((l) => l.phone).map(({ href, key, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={labels[key] ?? key}
            className={`flex h-11 w-10 items-center justify-center rounded-full ${active(href) ? "bg-brand-100 text-brand-700" : "text-stone-600"}`}
          >
            <Icon />
          </Link>
        ))}
      </div>

    </>
  );
}

/**
 * Phone bottom tab bar. Rendered outside the header: the header's backdrop blur would make it
 * the containing block for `position: fixed`, pinning the bar to the header instead of the screen.
 */
export function BottomTabs({ labels = {} }: { labels?: NavLabels }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      {/* Phone: bottom tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid grid-cols-5 rounded-3xl bg-white/95 shadow-[0_10px_30px_-10px_rgba(16,24,40,0.35)] ring-1 ring-stone-200/70 backdrop-blur sm:hidden"
      >
        {TABS.map(({ href, key, Icon, ...rest }) => {
          const primary = "primary" in rest && rest.primary;
          return (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
              active(href) ? "font-bold text-brand-700" : "text-stone-500"
            }`}
          >
            {primary ? (
              <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg ring-4 ring-[#f7f8f6]">
                <Icon />
              </span>
            ) : (
              <Icon />
            )}
            {labels[key] ?? key}
          </Link>
          );
        })}
      </nav>
    </>
  );
}
