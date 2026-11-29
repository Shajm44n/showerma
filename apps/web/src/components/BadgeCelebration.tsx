"use client";

import type { Badge } from "@fiteat/core";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AwardIcon, IconTile } from "@/components/Icons";

/** One-time celebration for newly earned badges. */
export function BadgeCelebration({ badges }: { badges: Badge[] }) {
  const [open, setOpen] = useState(badges.length > 0);

  useEffect(() => {
    if (badges.length === 0) return;
    void fetch("/api/progress/seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: badges.map((b) => b.id) }),
    });
  }, [badges]);

  if (!open || badges.length === 0) return null;
  const shown = badges.slice(0, 3);
  return (
    <div role="dialog" aria-modal="true" aria-label="New badge" className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-sm animate-[pop_.3s_ease-out] rounded-3xl bg-white p-6 text-center shadow-xl">
        <div className="flex justify-center">
          <IconTile tone="bg-amber-50 text-amber-600" size={72} round>
            <AwardIcon size={36} />
          </IconTile>
        </div>
        <h2 className="mt-3 text-xl font-bold">{shown.length > 1 ? "New badges!" : "New badge!"}</h2>
        <ul className="mt-2 space-y-1">
          {shown.map((b) => (
            <li key={b.id}>
              <b>{b.title}</b>
              <div className="text-sm text-stone-600">{b.description}</div>
            </li>
          ))}
        </ul>
        {badges.length > 3 && <p className="mt-1 text-sm text-stone-500">+{badges.length - 3} more</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Link href="/progress" className="btn-secondary" onClick={() => setOpen(false)}>
            See all
          </Link>
          <button type="button" className="btn" onClick={() => setOpen(false)}>
            Yay!
          </button>
        </div>
      </div>
    </div>
  );
}
