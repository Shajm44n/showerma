import { GroceryListSchema, toBuy } from "@fiteat/core";
import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { groceryPrompt } from "@/lib/claudePrompt";
import { db } from "@/lib/db";
import { isConnected } from "@/lib/delivery/client";
import { swiggyEnabled } from "@/lib/delivery/config";
import { requireContext } from "@/lib/page";
import { GroceryBuyer } from "./GroceryBuyer";
import { GroceryButton } from "./GroceryButton";

export const metadata = { title: "Grocery list · FitEat" };

export default async function GroceryPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const { userId, ctx } = await requireContext();
  const { connected, error } = await searchParams;
  const [latest, pantry, shops, instamartConnected] = await Promise.all([
    db.mealPlan.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    db.pantryItem.findMany({ where: { userId }, select: { name: true } }),
    db.shop.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    isConnected(userId, "instamart"),
  ]);
  const parsed = GroceryListSchema.safeParse(latest?.grocery);
  const list = parsed.success ? parsed.data : null;
  const pantryNames = pantry.map((p) => p.name);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/plan" className="text-sm text-brand-700">
          ← Plan
        </Link>
        <h1 className="text-2xl font-bold">Weekly grocery list</h1>
        <p className="text-sm text-stone-600">Everything for this week&apos;s plan, with local prices, and easy ways to buy it.</p>
      </div>

      {connected === "instamart" && !error && <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">Connected to Swiggy Instamart.</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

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
          <GroceryBuyer
            items={list.items}
            pantry={pantryNames}
            shops={shops.map((s) => ({ id: s.id, name: s.name, phone: s.phone, kind: s.kind }))}
            currency={ctx.profile.currency}
            customer={ctx.profile.name}
            lang={ctx.profile.language}
            weekBudget={ctx.profile.dailyBudget ? ctx.profile.dailyBudget * 7 : null}
            claudePrompt={groceryPrompt(ctx, toBuy(list, pantryNames))}
            instamartConnected={instamartConnected}
            instamartEnabled={swiggyEnabled()}
          />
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
