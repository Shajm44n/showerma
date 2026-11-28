"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BagIcon, CalendarIcon, CameraIcon, ChatIcon, HeartIcon, HomeIcon, PlugIcon, UserIcon } from "./Icons";

/** Main destinations: bottom tab bar on phones, top bar on larger screens. */
const TABS = [
  { href: "/dashboard", label: "Today", Icon: HomeIcon },
  { href: "/meals", label: "Log meal", Icon: CameraIcon },
  { href: "/plan", label: "Plan", Icon: CalendarIcon },
  { href: "/delivery", label: "Order", Icon: BagIcon },
  { href: "/companion", label: "Chat", Icon: ChatIcon },
];
const SECONDARY = [
  { href: "/health", label: "Health", Icon: HeartIcon },
  { href: "/connect", label: "Connect AI", Icon: PlugIcon },
  { href: "/onboarding", label: "Profile", Icon: UserIcon },
];

export function Nav() {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      {/* Desktop / tablet */}
      <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
        {[...TABS, ...SECONDARY].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${
              active(l.href) ? "bg-brand-100 font-medium text-brand-700" : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>

      {/* Phone: secondary links in the header */}
      <div className="flex items-center gap-1 sm:hidden">
        {SECONDARY.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={`flex h-11 w-11 items-center justify-center rounded-full ${active(href) ? "bg-brand-100 text-brand-700" : "text-stone-600"}`}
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
export function BottomTabs() {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <>
      {/* Phone: bottom tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        {TABS.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
              active(href) ? "font-semibold text-brand-700" : "text-stone-500"
            }`}
          >
            <Icon />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
