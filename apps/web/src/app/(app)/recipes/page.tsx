import { RecipeSchema } from "@fiteat/core";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireContext, WEEKDAYS } from "@/lib/page";
import { cookHref } from "@/lib/recipes";

export const metadata = { title: "Cook at home · FitEat" };

const SLOT_EMOJI: Record<string, string> = { breakfast: "🌅", lunch: "🍛", snack: "🍎", dinner: "🌙" };

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { userId, ctx } = await requireContext();
  const { day } = await searchParams;
  const today = WEEKDAYS[new Date().getDay()]!;
  const plan = ctx.plan;
  const selected = plan?.days.find((d) => d.day.toLowerCase() === (day ?? today).toLowerCase()) ?? plan?.days[0];
  const recent = await db.recipe.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6 });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Cook at home</h1>
        <p className="text-sm text-stone-600">Healthy versions of the dishes in your plan: measured oil, more vegetables, same taste.</p>
      </div>

      {!plan || !selected ? (
        <p className="card text-sm">
          Create a meal plan first, then cook any dish from it.{" "}
          <Link href="/plan" className="text-brand-700 underline">
            Go to Plan
          </Link>
        </p>
      ) : (
        <>
          <nav aria-label="Day" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {plan.days.map((d) => (
              <Link
                key={d.day}
                href={`/recipes?day=${d.day}`}
                aria-current={d.day === selected.day ? "page" : undefined}
                className={`chip shrink-0 px-3 py-1.5 text-sm ${d.day === selected.day ? "bg-brand-600 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"}`}
              >
                {d.day === today ? "Today" : d.day.slice(0, 3)}
              </Link>
            ))}
          </nav>
          <ul className="space-y-2">
            {selected.meals.map((m, i) => (
              <li key={i}>
                <Link href={cookHref(m)} className="card flex items-center gap-3" data-testid="cook-link">
                  <span className="text-2xl" aria-hidden>
                    {SLOT_EMOJI[m.slot] ?? "🍽️"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{m.dish}</span>
                    <span className="block text-sm text-stone-600">
                      {m.portion} · {Math.round(m.calories)} kcal
                    </span>
                  </span>
                  <span className="text-brand-700">Cook ›</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/plan/grocery" className="btn-secondary w-full">
            🛒 Buy the ingredients for the week
          </Link>
        </>
      )}

      {recent.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Your recipes</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {recent.map((r) => {
              const data = RecipeSchema.safeParse(r.data);
              if (!data.success) return null;
              const [dish] = r.dishKey.split("|");
              return (
                <li key={r.id} className="card text-sm">
                  <div className="font-medium">{data.data.title}</div>
                  <div className="text-stone-500">
                    {data.data.timeMinutes} min · {Math.round(data.data.perServing.calories)} kcal/serving
                  </div>
                  <span className="sr-only">{dish}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
