"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavLabels } from "./Nav";
import { LockIcon, LogoutIcon, UserIcon } from "./Icons";

/** Account button in the header on every screen: profile, privacy and log out. */
export function AccountMenu({ labels = {} }: { labels?: NavLabels }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const L = (k: keyof NavLabels, fallback: string) => labels[k] ?? fallback;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }

  const item = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] text-stone-700 hover:bg-stone-100";
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={L("nav.account", "Account")}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`flex h-11 w-11 items-center justify-center rounded-full ${open || path.startsWith("/onboarding") ? "bg-brand-100 text-brand-700" : "text-stone-600 hover:bg-stone-100"}`}
        data-testid="account-menu"
      >
        <UserIcon />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-30 w-56 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-lg">
          <Link role="menuitem" href="/onboarding" className={item} onClick={() => setOpen(false)}>
            <UserIcon size={20} /> {L("nav.profile", "Profile")}
          </Link>
          <Link role="menuitem" href="/privacy" className={item} onClick={() => setOpen(false)}>
            <LockIcon size={20} /> {L("nav.privacy", "Privacy")}
          </Link>
          <div className="my-1 border-t border-stone-100" />
          <button role="menuitem" type="button" onClick={logout} disabled={busy} className={`${item} !text-red-700`} data-testid="menu-logout">
            <LogoutIcon size={20} /> {busy ? "…" : L("nav.logout", "Log out")}
          </button>
        </div>
      )}
    </div>
  );
}
