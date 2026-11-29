import { allowanceFor, DeliverySuggestionSchema, formatMoney, MealSlot, rankDeliverySuggestions } from "@fiteat/core";
import Link from "next/link";
import { z } from "zod";
import { AiNotice } from "@/components/AiNotice";
import { AskClaude } from "@/components/AskClaude";
import { deliveryPrompt } from "@/lib/claudePrompt";
import { db } from "@/lib/db";
import { isConnected } from "@/lib/delivery/client";
import { DELIVERY_PROVIDERS, swiggyEnabled } from "@/lib/delivery/config";
import { nextMealSlot } from "@/lib/context";
import { requireContext } from "@/lib/page";
import { DeliveryFinder } from "./DeliveryFinder";
import { ExternalSuggestions, type ExternalBatch } from "./ExternalSuggestions";

export default async function DeliveryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string; slot?: string; craving?: string }>;
}) {
  const { userId, ctx } = await requireContext();
  const { error, connected, slot, craving } = await searchParams;
  const swiggyConnected = await isConnected(userId, "swiggy");
  const b = ctx.budget;
  // Plan this order within the current meal's share of the day.
  const mealSlot = slot ? slotNow(slot) : nextMealSlot(ctx);
  const share = allowanceFor(ctx.allowances, mealSlot);

  // Suggestions sent back by the user's own AI assistant (e.g. Claude with Zomato), last 2 days.
  const rows = await db.externalSuggestion.findMany({
    where: { userId, createdAt: { gte: new Date(new Date().getTime() - 2 * 24 * 3600 * 1000) } },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  const batches: ExternalBatch[] = rows.map((r) => {
    const parsed = z.array(DeliverySuggestionSchema).safeParse(r.suggestions);
    const slotParsed = MealSlot.safeParse(r.slot);
    return {
      id: r.id,
      source: r.source,
      slot: slotParsed.success ? slotParsed.data : null,
      createdAt: r.createdAt.toISOString(),
      notes: r.notes,
      suggestions: rankDeliverySuggestions(parsed.success ? parsed.data : [], {
        remainingBudget: allowanceFor(ctx.allowances, slotParsed.success ? slotParsed.data : mealSlot).budget,
        remainingCalories: allowanceFor(ctx.allowances, slotParsed.success ? slotParsed.data : mealSlot).calories,
        allergies: ctx.profile.allergies,
      }),
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Order food</h1>
        <p className="mt-1 text-sm text-stone-600">
          Get meals that fit your calories, budget and health from Zomato or Swiggy. You always place the order yourself.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="text-xs uppercase tracking-wide text-stone-500">For this {mealSlot}</div>
          <div className="mt-1 text-xl font-semibold">≤ {share.calories} kcal</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wide text-stone-500">Spend up to</div>
          <div className="mt-1 text-xl font-semibold">
            {share.budget === null ? "No budget set" : formatMoney(share.budget, b.currency)}
          </div>
          {b.daily === null && (
            <a href="/onboarding" className="text-sm text-brand-700 underline">
              Set a daily budget
            </a>
          )}
        </div>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {connected && !error && (
        <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">Connected to {DELIVERY_PROVIDERS.swiggy.name}.</p>
      )}

      <Link href={`/ask?slot=${mealSlot}`} className="card flex items-center gap-3" data-testid="delivery-ask">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-400 text-2xl" aria-hidden>
          🤔
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Already browsing Swiggy or Zomato?</span>
          <span className="block text-sm text-stone-600">Screenshot the menu and I&apos;ll pick what fits this meal.</span>
        </span>
        <span aria-hidden>›</span>
      </Link>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Find it on Zomato with Claude</h2>
        <AskClaude prompt={deliveryPrompt(ctx, mealSlot, "Zomato", craving)} />
        <p className="text-xs text-stone-500">
          First time? <Link href="/connect" className="text-brand-700 underline">Set up Claude + Zomato</Link> (2 minutes, free).
        </p>
      </section>

      {batches.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">From Claude</h2>
            <Link href="/connect" className="text-sm text-brand-700 underline">
              Manage
            </Link>
          </div>
          <AiNotice compact />
          <ExternalSuggestions batches={batches} currency={b.currency} defaultSlot={mealSlot} />
        </section>
      )}

      {swiggyEnabled() && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Search Swiggy in FitEat</h2>
          <DeliveryFinder provider="swiggy" providerName={DELIVERY_PROVIDERS.swiggy.name} connected={swiggyConnected} initialSlot={mealSlot} initialCraving={craving} />
        </section>
      )}
    </div>
  );
}

function slotNow(param?: string): MealSlot {
  const parsed = MealSlot.safeParse(param);
  if (parsed.success) return parsed.data;
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 19 ? "snack" : "dinner";
}
