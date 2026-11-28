"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dashboard", label: "Today" },
  { href: "/meals", label: "Meals" },
  { href: "/plan", label: "Plan" },
  { href: "/delivery", label: "Delivery" },
  { href: "/health", label: "Health" },
  { href: "/companion", label: "Companion" },
  { href: "/workouts", label: "Workouts" },
  { href: "/recipes", label: "Recipes" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {LINKS.map((l) => {
        const active = path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${
              active ? "bg-brand-100 font-medium text-brand-700" : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
