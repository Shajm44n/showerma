"use client";

import { formatMoney, localDate, type FoodItem, type MealSlot, type SlotAllowance } from "@fiteat/core";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MealEditor } from "@/components/MealEditor";

export interface HistoryMeal {
  id: string;
  title: string;
  slot: MealSlot;
  items: FoodItem[];
  calories: number;
  cost: number | null;
  photoPath: string | null;
  eatenAt: string;
}

const SLOT_STYLE: Record<MealSlot, { emoji: string; bg: string }> = {
  breakfast: { emoji: "🌅", bg: "bg-amber-100" },
  lunch: { emoji: "🍛", bg: "bg-orange-100" },
  snack: { emoji: "🍪", bg: "bg-pink-100" },
  dinner: { emoji: "🌙", bg: "bg-indigo-100" },
};

/** Day and time in the user's own time zone (same on the server and the phone, so no flicker). */
function dayLabel(iso: string, tz: string): string {
  const day = localDate(new Date(iso), tz);
  if (day === localDate(new Date(), tz)) return "Today";
  if (day === localDate(new Date(Date.now() - 86_400_000), tz)) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: tz });
}
const timeLabel = (iso: string, tz: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: tz });

/** The last 7 days of meals, grouped by day. Tap any meal to edit, re-photo or delete it. */
export function MealHistory({
  meals,
  editId,
  slotLabels,
  lang,
  allowances,
  currency,
  timeZone,
}: {
  meals: HistoryMeal[];
  timeZone: string;
  editId?: string;
  slotLabels: Record<MealSlot, string>;
  lang: "en" | "ml";
  allowances: SlotAllowance[];
  currency: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<HistoryMeal | null>(null);

  // Opened from a link (?edit=id): open after hydration, since the editor shows phone-local times.
  useEffect(() => {
    const m = editId ? meals.find((x) => x.id === editId) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (m) setEditing(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const days = new Map<string, HistoryMeal[]>();
  for (const m of meals) {
    const k = dayLabel(m.eatenAt, timeZone);
    days.set(k, [...(days.get(k) ?? []), m]);
  }

  return (
    <>
      {toast && (
        <p className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl bg-stone-900 px-4 py-3 text-center text-sm text-white shadow-lg" role="status">
          {toast}
        </p>
      )}
      {meals.length === 0 ? (
        <p className="text-sm text-stone-500">Nothing logged yet. Your meals will show up here, and you can edit them any time.</p>
      ) : (
        <div className="space-y-4">
          {[...days.entries()].map(([day, list]) => (
            <section key={day}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
                {day} · {Math.round(list.reduce((s, m) => s + m.calories, 0))} kcal
              </h3>
              <ul className="space-y-2">
                {list.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setEditing(m)}
                      className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 pr-3 text-left ring-1 ring-stone-200 transition active:scale-[0.99]"
                      data-testid="history-meal"
                    >
                      {m.photoPath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/api/uploads/${m.photoPath}`} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                      ) : (
                        <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-2xl ${SLOT_STYLE[m.slot]?.bg ?? "bg-stone-100"}`} aria-hidden>
                          {SLOT_STYLE[m.slot]?.emoji ?? "🍽️"}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{m.title}</span>
                        <span className="block text-xs text-stone-500">
                          {slotLabels[m.slot] ?? m.slot} · {timeLabel(m.eatenAt, timeZone)}
                          {m.cost != null && ` · ${formatMoney(m.cost, currency)}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold">{Math.round(m.calories)}</span>
                        <span className="block text-[10px] uppercase text-stone-500">kcal</span>
                      </span>
                      <span className="text-stone-400" aria-hidden>
                        ✎
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Edit meal">
          <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Edit meal</h2>
              <button type="button" onClick={() => setEditing(null)} className="-m-2 p-2 text-2xl leading-none text-stone-500" aria-label="Close">
                ×
              </button>
            </div>
            <MealEditor
              mode="edit"
              mealId={editing.id}
              initial={{ title: editing.title, slot: editing.slot, items: editing.items, cost: editing.cost, photoPath: editing.photoPath, eatenAt: editing.eatenAt }}
              slotLabels={slotLabels}
              lang={lang}
              allowances={allowances}
              currency={currency}
              onSaved={(title, info) => {
                setEditing(null);
                setToast(
                  info?.deleted
                    ? `Deleted “${title}”.`
                    : info?.photoNotStored
                      ? `Saved “${title}”. We used the photo for the calories; photos aren't kept yet.`
                      : `Saved “${title}”.`,
                );
                router.refresh();
              }}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      )}
    </>
  );
}
