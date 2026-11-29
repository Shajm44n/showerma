import { FoodItemSchema, type MealSlot } from "@fiteat/core";
import { z } from "zod";
import { strings, type MsgKey } from "@/lib/i18n";
import { userTimeZone } from "@/lib/context";
import { recentMeals, requireContext } from "@/lib/page";

const KEYS: MsgKey[] = ["slot.breakfast", "slot.lunch", "slot.snack", "slot.dinner", "slot.mid_morning", "slot.late_night", "log.title", "log.whichMeal", "log.takePhoto", "log.useCamera", "log.fromGallery", "log.pickPhoto", "log.describe", "log.noPhoto", "log.quickAdd", "log.quickAddHint", "log.whatDidYouEat", "log.estimate", "log.back", "log.logMeal", "log.cancel", "log.speak", "log.listening", "log.servings"];
import { MealHistory } from "./MealHistory";
import { MealLogger } from "./MealLogger";

export default async function MealsPage({ searchParams }: { searchParams: Promise<{ slot?: string; voice?: string; edit?: string; date?: string }> }) {
  const { slot, voice, edit, date } = await searchParams;
  const initialDay = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
  const { userId, ctx } = await requireContext();
  const meals = await recentMeals(userId, 7);
  const currency = ctx.profile.currency;
  const labels = strings(ctx.profile.language, KEYS);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{labels["log.title"]}</h1>
      <section className="card">
        <MealLogger
          initialSlot={slot}
          labels={labels}
          lang={ctx.profile.language}
          allowances={ctx.allowances}
          currency={currency}
          voice={voice === "1"}
          timeZone={userTimeZone(ctx.profile)}
          initialDay={initialDay}
        />
      </section>
      <section className="card" id="history">
        <h2 className="mb-3 text-lg font-semibold">Last 7 days</h2>
        <MealHistory
          meals={meals.map((m) => ({
            id: m.id,
            title: m.title,
            slot: m.slot as MealSlot,
            items: z.array(FoodItemSchema).catch([]).parse(m.items),
            calories: m.calories,
            cost: m.cost,
            photoPath: m.photoPath,
            eatenAt: m.eatenAt.toISOString(),
          }))}
          editId={edit}
          slotLabels={{ breakfast: labels["slot.breakfast"], lunch: labels["slot.lunch"], snack: labels["slot.snack"], dinner: labels["slot.dinner"], mid_morning: labels["slot.mid_morning"], late_night: labels["slot.late_night"] }}
          lang={ctx.profile.language}
          allowances={ctx.allowances}
          currency={currency}
          timeZone={userTimeZone(ctx.profile)}
        />
      </section>
    </div>
  );
}
