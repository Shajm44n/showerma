import { formatMoney } from "@fiteat/core";
import { recentMeals, requireContext } from "@/lib/page";
import { MealLogger } from "./MealLogger";

export default async function MealsPage({ searchParams }: { searchParams: Promise<{ slot?: string }> }) {
  const { slot } = await searchParams;
  const { userId, ctx } = await requireContext();
  const meals = await recentMeals(userId, 7);
  const currency = ctx.profile.currency;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Log a meal</h1>
      <section className="card">
        <MealLogger initialSlot={slot} />
      </section>
      <section className="card">
        <h2 className="mb-3 font-semibold">Last 7 days</h2>
        {meals.length ? (
          <ul className="divide-y divide-stone-100">
            {meals.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3 text-sm">
                {m.photoPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/uploads/${m.photoPath}`} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-lg" aria-hidden>
                    🍽️
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{m.title}</div>
                  <div className="text-stone-500">
                    <span className="capitalize">{m.slot}</span> · {m.eatenAt.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                  </div>
                </div>
                <div className="shrink-0 text-right text-stone-600">
                  <div>{Math.round(m.calories)} kcal</div>
                  {m.cost != null && <div className="text-xs">{formatMoney(m.cost, currency)}</div>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">Nothing logged yet.</p>
        )}
      </section>
    </div>
  );
}
