import Link from "next/link";
import { AiNotice } from "@/components/AiNotice";
import { requireContext } from "@/lib/page";
import { cachedRecipe, RecipeRequestSchema } from "@/lib/recipes";
import { CookMode } from "./CookMode";
import { RecipeLoader } from "./RecipeLoader";

export const metadata = { title: "Cook · FitEat" };

export default async function CookPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { userId, ctx } = await requireContext();
  const parsed = RecipeRequestSchema.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <p className="card text-sm">
        Pick a dish from your plan to cook.{" "}
        <Link href="/recipes" className="text-brand-700 underline">
          Recipes
        </Link>
      </p>
    );
  }
  const recipe = await cachedRecipe(userId, parsed.data, ctx.profile.language);
  return (
    <div className="space-y-4">
      <Link href="/recipes" className="text-sm text-brand-700">
        ← Recipes
      </Link>
      {recipe ? <CookMode recipe={recipe} slot={parsed.data.slot} /> : <RecipeLoader request={parsed.data} />}
      <AiNotice compact />
    </div>
  );
}
