import { formatMoney, GroceryListSchema, type GrocerySection } from "@fiteat/core";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { db } from "@/lib/db";
import { requireContext } from "@/lib/page";
import { GroceryButton } from "./GroceryButton";

export const metadata = { title: "Grocery list · FitEat" };

const SECTIONS: Record<GrocerySection, string> = {
  vegetables: "🥬 Vegetables",
  fruits: "🍌 Fruits",
  grains: "🌾 Rice, flour & grains",
  pulses: "🫘 Pulses",
  fish_meat_eggs: "🐟 Fish, meat & eggs",
  dairy: "🥛 Dairy",
  spices_oil: "🧂 Spices & oil",
  other: "🥥 Other",
};

export default async function GroceryPage() {
  const { userId, ctx } = await requireContext();
  const latest = await db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  const parsed = GroceryListSchema.safeParse(latest?.grocery);
  const list = parsed.success ? parsed.data : null;
  const money = (n: number) => formatMoney(n, ctx.profile.currency);
  const weekBudget = ctx.profile.dailyBudget ? ctx.profile.dailyBudget * 7 : null;

  return (
    <div className="space-y-5">
      <div className="print:hidden">
        <Link href="/plan" className="text-sm text-brand-700">
          ← Plan
        </Link>
        <h1 className="text-2xl font-bold">Weekly grocery list</h1>
        <p className="text-sm text-stone-600">Everything for this week&apos;s plan in one list, with local prices and where to buy.</p>
      </div>

      {!latest ? (
        <p className="card text-sm">
          Create a meal plan first.{" "}
          <Link href="/plan" className="text-brand-700 underline">
            Go to Plan
          </Link>
        </p>
      ) : !list ? (
        <GroceryButton />
      ) : (
        <>
          <div className="card flex flex-wrap items-baseline justify-between gap-2">
            <span>
              Estimated total <b className="text-lg">{list.totalEstimatedCost !== null ? money(list.totalEstimatedCost) : "-"}</b>
            </span>
            {weekBudget && <span className="text-sm text-stone-600">Your weekly food budget: {money(weekBudget)}</span>}
          </div>
          {(Object.keys(SECTIONS) as GrocerySection[]).map((sec) => {
            const items = list.items.filter((i) => i.section === sec);
            if (!items.length) return null;
            return (
              <section key={sec} className="card space-y-2" data-testid="grocery-section">
                <h2 className="font-semibold">{SECTIONS[sec]}</h2>
                <ul className="divide-y divide-stone-100">
                  {items.map((i) => (
                    <li key={i.name} className="flex items-start gap-3 py-2">
                      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-brand-600" aria-label={`Bought ${i.name}`} />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">
                          {i.name} <span className="font-normal text-stone-600">· {i.quantity}</span>
                        </div>
                        {i.whereToBuy && <div className="text-xs text-stone-500">{i.whereToBuy}</div>}
                      </div>
                      {i.estimatedCost !== null && <span className="text-sm text-stone-600">~{money(i.estimatedCost)}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {list.tips.length > 0 && (
            <section className="card">
              <h2 className="font-semibold">Save money</h2>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                {list.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          )}
          <AiNotice compact />
          <GroceryButton again />
        </>
      )}
    </div>
  );
}
