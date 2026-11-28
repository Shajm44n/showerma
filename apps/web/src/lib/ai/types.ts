import type { LabReport, MealEstimate, MealPlan } from "@fiteat/core";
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
  readonly name: "mock" | "claude" | "openrouter";
  extractLabReport(file: FileInput): Promise<LabReport>;
  estimateMeal(photo: FileInput, hint: string | undefined, ctx: UserContext | null): Promise<MealEstimate>;
  generatePlan(ctx: UserContext, request?: string): Promise<MealPlan>;
  /** Streams the companion's reply as text chunks. */
  companionReply(ctx: UserContext, history: ChatTurn[]): AsyncIterable<string>;
}

export class AIError extends Error {}
