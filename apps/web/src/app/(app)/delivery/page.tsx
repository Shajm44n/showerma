import { formatMoney } from "@fiteat/core";
import { isConnected } from "@/lib/delivery/client";
import { DELIVERY_PROVIDERS } from "@/lib/delivery/config";
import { requireContext } from "@/lib/page";
import { DeliveryFinder } from "./DeliveryFinder";

export default async function DeliveryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string; slot?: string; craving?: string }>;
}) {
  const { userId, ctx } = await requireContext();
  const { error, connected, slot, craving } = await searchParams;
  const swiggyConnected = await isConnected(userId, "swiggy");
  const cal = ctx.today.progress.find((p) => p.key === "calories");
  const remainingKcal = Math.max(0, (cal?.target ?? 0) - (cal?.eaten ?? 0));
  const b = ctx.budget;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Order food</h1>
        <p className="mt-1 text-sm text-stone-600">
          FitEat looks through {DELIVERY_PROVIDERS.swiggy.name} restaurants near you for meals that fit your calories, budget and
          health. It only reads menus; you order in the Swiggy app.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="text-xs uppercase tracking-wide text-stone-500">Calories left</div>
          <div className="mt-1 text-xl font-semibold">{remainingKcal} kcal</div>
        </div>
        <div className="card">
          <div className="text-xs uppercase tracking-wide text-stone-500">Budget left</div>
          <div className="mt-1 text-xl font-semibold">
            {b.remaining === null ? "No budget set" : formatMoney(b.remaining, b.currency)}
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

      <DeliveryFinder
        provider="swiggy"
        providerName={DELIVERY_PROVIDERS.swiggy.name}
        connected={swiggyConnected}
        initialSlot={slot}
        initialCraving={craving}
      />
    </div>
  );
}
