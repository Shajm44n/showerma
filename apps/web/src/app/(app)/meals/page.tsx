import { recentMeals, requireContext } from "@/lib/page";
import { MealLogger } from "./MealLogger";

export default async function MealsPage() {
  const { userId } = await requireContext();
  const meals = await recentMeals(userId, 7);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Meals</h1>
      <section className="card">
        <h2 className="mb-3 font-semibold">Log a meal</h2>
        <MealLogger />
      </section>
      <section className="card">
        <h2 className="mb-3 font-semibold">Last 7 days</h2>
        {meals.length ? (
          <ul className="divide-y divide-stone-100">
            {meals.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
                {m.photoPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/uploads/${m.photoPath}`} alt="" className="h-12 w-12 rounded-lg object-cover" />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-stone-100" />
                )}
                <div className="flex-1">
                  <div className="font-medium">{m.title}</div>
                  <div className="text-stone-500">
                    <span className="capitalize">{m.slot}</span> · {m.eatenAt.toLocaleString()}
                  </div>
                </div>
                <div className="text-right text-stone-600">
                  <div>
                    {Math.round(m.calories)} kcal{m.cost != null ? ` · ${Math.round(m.cost)}` : ""}
                  </div>
                  <div className="text-xs">
                    P {Math.round(m.proteinG)} · C {Math.round(m.carbsG)} · F {Math.round(m.fatG)}
                  </div>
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
