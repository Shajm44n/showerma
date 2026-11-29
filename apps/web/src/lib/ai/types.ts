import type { DeliveryResult, FoodAdvice, GroceryList, LabReport, MealEstimate, MealPlan, MealSlot, PlannedMeal, Recipe } from "@fiteat/core";
import type { DeliveryTools } from "../delivery/client";
import type { GroceryChoiceInput } from "./prompts";
import type { UserContext } from "../context";

export interface FileInput {
  base64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" | "application/pdf";
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/**
 * Everything FitEat asks an AI to do. Results are always validated with @fiteat/core
 * schemas and checked by deterministic rules before they reach the user.
 */
export interface AIProvider {
  readonly name: "mock" | "claude" | "openrouter" | "unavailable";
  extractLabReport(file: FileInput): Promise<LabReport>;
  /** Estimates a meal from a photo, or from a text description alone when photo is null. */
  estimateMeal(photo: FileInput | null, hint: string | undefined, ctx: UserContext | null): Promise<MealEstimate>;
  generatePlan(ctx: UserContext, request?: string): Promise<MealPlan>;
  /** One weekly shopping list for the plan, with local prices and where to buy. */
  groceryList(ctx: UserContext, plan: MealPlan): Promise<GroceryList>;
  /** Picks the best store product (and pack count) for each grocery item from search results. */
  chooseGroceryProducts(ctx: UserContext, items: GroceryChoiceInput[]): Promise<GroceryChoice[]>;
  /** Reads photos of menus, food or delivery-app screenshots and rates the dishes for this meal. */
  adviseFromImages(ctx: UserContext, images: FileInput[], req: { slot: MealSlot; question?: string }): Promise<FoodAdvice>;
  /** A healthy home recipe for a planned dish, one serving = the planned portion. */
  recipe(ctx: UserContext, meal: RecipeRequest): Promise<Recipe>;
  /** Streams the companion's reply as text chunks. */
  companionReply(ctx: UserContext, history: ChatTurn[]): AsyncIterable<string>;
  /** Uses read-only delivery-app tools (search, menus) to find meals that fit the user's day. */
  suggestDelivery(ctx: UserContext, tools: DeliveryTools, request: DeliveryRequest): Promise<DeliveryResult>;
}

export interface DeliveryRequest {
  slot: "breakfast" | "lunch" | "snack" | "dinner";
  craving?: string;
}

export class AIError extends Error {}

export type RecipeRequest = Pick<PlannedMeal, "dish" | "slot" | "portion" | "calories" | "proteinG">;

export interface GroceryChoice {
  item: string;
  productId: string | null;
  count: number;
  reason: string;
}
