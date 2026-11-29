import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  FoodAdviceSchema,
  type FoodAdvice,
  GroceryListSchema,
  RecipeSchema,
  type Recipe,
  type GroceryList,
  LabReportSchema,
  MealEstimateSchema,
  MealPlanSchema,
  type LabReport,
  type MealEstimate,
  type MealPlan,
} from "@fiteat/core";
import { z } from "zod";
import type { UserContext } from "../context";
import {
  AiFoodAdvice,
  AiGroceryChoice,
  AiGroceryList,
  AiRecipe,
  AiLabReport,
  AiMealEstimate,
  AiMealPlan,
  companionSystem,
  ADVICE_SYSTEM,
  adviceUser,
  GROCERY_CHOICE_SYSTEM,
  GROCERY_SYSTEM,
  groceryChoiceUser,
  RECIPE_SYSTEM,
  recipeUser,
  groceryUser,
  LAB_SYSTEM,
  LAB_USER,
  mealSystem,
  mealUser,
  PLAN_SYSTEM,
  planUser,
} from "./prompts";
import { AIError, type AIProvider, type ChatTurn, type FileInput } from "./types";

const MODEL = "claude-opus-5-5";
// Re-run safety-classifier declines on Anthropic's recommended fallback model.
const BETAS = ["server-side-fallback-2026-07-01"];

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

function fileBlock(file: FileInput): Anthropic.Beta.BetaContentBlockParam {
  return file.mediaType === "application/pdf"
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: file.base64 } }
    : { type: "image", source: { type: "base64", media_type: file.mediaType, data: file.base64 } };
}

function checkStop(message: { stop_reason: string | null }) {
  if (message.stop_reason === "refusal") throw new AIError("The AI declined this request.");
  if (message.stop_reason === "max_tokens") throw new AIError("The AI response was cut off. Please try again.");
}

async function parse<S extends z.ZodType>(
  schema: S,
  params: {
    system: string;
    content: Anthropic.Beta.BetaContentBlockParam[];
    effort: "low" | "medium" | "high";
    maxTokens: number;
  },
): Promise<z.infer<S>> {
  const stream = getClient().beta.messages.stream({
    model: MODEL,
    max_tokens: params.maxTokens,
    betas: BETAS,
    fallbacks: "default",
    system: params.system,
    output_config: { effort: params.effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content: params.content }],
  });
  const message = await stream.finalMessage();
  checkStop(message);
  const text = message.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  const parsed = schema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new AIError("The AI returned data in an unexpected format.");
  return parsed.data;
}

export const claudeProvider: AIProvider = {
  name: "claude",

  async extractLabReport(file): Promise<LabReport> {
    const out = await parse(AiLabReport, {
      system: LAB_SYSTEM,
      content: [fileBlock(file), { type: "text", text: LAB_USER }],
      effort: "medium",
      maxTokens: 16000,
    });
    return LabReportSchema.parse(out);
  },

  async estimateMeal(photo, hint, ctx): Promise<MealEstimate> {
    const out = await parse(AiMealEstimate, {
      system: mealSystem(ctx),
      content: photo ? [fileBlock(photo), { type: "text", text: mealUser(hint) }] : [{ type: "text", text: mealUser(hint, false) }],
      effort: "low",
      maxTokens: 8000,
    });
    return MealEstimateSchema.parse(out);
  },

  async generatePlan(ctx, request): Promise<MealPlan> {
    const out = await parse(AiMealPlan, {
      system: PLAN_SYSTEM,
      content: [{ type: "text", text: planUser(ctx, request) }],
      effort: "high",
      maxTokens: 32000,
    });
    return MealPlanSchema.parse(out);
  },

  async groceryList(ctx, plan): Promise<GroceryList> {
    const out = await parse(AiGroceryList, {
      system: GROCERY_SYSTEM,
      content: [{ type: "text", text: groceryUser(ctx, plan) }],
      effort: "medium",
      maxTokens: 16000,
    });
    return GroceryListSchema.parse(out);
  },

  async adviseFromImages(ctx, images, req): Promise<FoodAdvice> {
    const out = await parse(AiFoodAdvice, {
      system: ADVICE_SYSTEM,
      content: [...images.map(fileBlock), { type: "text", text: adviceUser(ctx, req.slot, req.question) }],
      effort: "medium",
      maxTokens: 12000,
    });
    return FoodAdviceSchema.parse(out);
  },

  async chooseGroceryProducts(ctx, items) {
    const out = await parse(AiGroceryChoice, {
      system: GROCERY_CHOICE_SYSTEM,
      content: [{ type: "text", text: groceryChoiceUser(ctx, items) }],
      effort: "low",
      maxTokens: 8000,
    });
    return out.choices;
  },

  async recipe(ctx, meal): Promise<Recipe> {
    const out = await parse(AiRecipe, {
      system: RECIPE_SYSTEM,
      content: [{ type: "text", text: recipeUser(ctx, meal) }],
      effort: "medium",
      maxTokens: 12000,
    });
    return RecipeSchema.parse(out);
  },

  async *companionReply(ctx: UserContext, history: ChatTurn[]) {
    const stream = getClient().beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: companionSystem(ctx),
      messages: history.map((t) => ({ role: t.role, content: t.content })),
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }
    checkStop(await stream.finalMessage());
  },

  async suggestDelivery() {
    throw new AIError("Delivery suggestions aren't available right now. Try ordering with Claude instead.");
  },
};
