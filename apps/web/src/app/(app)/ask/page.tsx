import { MealSlot } from "@fiteat/core";
import { nextMealSlot } from "@/lib/context";
import { t } from "@/lib/i18n";
import { requireContext } from "@/lib/page";
import { AskWithPhotos } from "./AskWithPhotos";

export const metadata = { title: "Help me pick · FitEat" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ slot?: string }> }) {
  const { ctx } = await requireContext();
  const { slot } = await searchParams;
  const parsed = MealSlot.safeParse(slot);
  const lang = ctx.profile.language;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold">{lang === "ml" ? "എന്ത് കഴിക്കണം?" : "Help me pick"}</h1>
        <p className="text-sm text-stone-600">
          Show me a menu, the food in front of you, or screenshots from a delivery app. I&apos;ll pick what fits your goal, labs and
          budget for this meal.
        </p>
      </div>
      <AskWithPhotos
        initialSlot={parsed.success ? parsed.data : nextMealSlot(ctx)}
        lang={lang}
        slotLabels={{ breakfast: t(lang, "slot.breakfast"), lunch: t(lang, "slot.lunch"), snack: t(lang, "slot.snack"), dinner: t(lang, "slot.dinner"), mid_morning: t(lang, "slot.mid_morning"), late_night: t(lang, "slot.late_night") }}
      />
    </div>
  );
}
