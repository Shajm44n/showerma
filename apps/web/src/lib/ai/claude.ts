import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  LabMarkerCode,
  LabReportSchema,
  MealEstimateSchema,
  MealPlanSchema,
  MealSlot,
  type LabReport,
  type MealEstimate,
  type MealPlan,
} from "@fiteat/core";
import { z } from "zod";
import { contextToPrompt, type UserContext } from "../context";
import { AIError, type AIProvider, type ChatTurn, type FileInput } from "./types";

const MODEL = "claude-opus-5-5";
// Re-run safety-classifier declines on Anthropic's recommended fallback model.
const BETAS = ["server-side-fallback-2026-07-01"];

// Output schemas for structured outputs. Kept free of numeric constraints (min/max);
// results are re-validated with the stricter @fiteat/core schemas afterwards.
const AiLabReport = z.object({
  takenOn: z.string().nullable().describe("Sample date as YYYY-MM-DD, or null if not printed"),
  labName: z.string().nullable(),
  markers: z.array(
    z.object({
      code: LabMarkerCode.describe('Best matching marker code; "other" for anything not listed'),
      name: z.string().describe("Marker name exactly as printed"),
      value: z.number(),
      unit: z.string().describe("Unit exactly as printed, e.g. mg/dL, mmol/L, %"),
      refLow: z.number().nullable(),
      refHigh: z.number().nullable(),
    }),
  ),
});

const AiItem = z.object({
  name: z.string(),
  portion: z.string(),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  fiberG: z.number(),
});

const AiMealEstimate = z.object({
  title: z.string(),
  items: z.array(AiItem),
  confidence: z.enum(["low", "medium", "high"]),
  notes: z.string().describe("Assumptions about portions/oil, and anything that could not be identified"),
});

const AiMealPlan = z.object({
  days: z.array(
    z.object({
      day: z.string(),
      meals: z.array(AiItem.omit({ name: true }).extend({ slot: MealSlot, dish: z.string(), why: z.string() })),
    }),
  ),
  notes: z.string(),
});

const SAFETY = `You are FitEat, a nutrition companion app. You are not a doctor.
- Never diagnose, never prescribe medication or supplement doses, never contradict a doctor.
- When values look concerning, suggest seeing a doctor in a calm, supportive way.
- Calorie and macro targets are computed by the app with safety limits; follow them, never go below them.
- Respect allergies and diet type strictly.`;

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
      system: `${SAFETY}\nYou extract values from blood test reports. Copy numbers and units exactly as printed; never guess or convert. Skip anything you cannot read clearly.`,
      content: [fileBlock(file), { type: "text", text: "Extract every test result in this report." }],
      effort: "medium",
      maxTokens: 16000,
    });
    return LabReportSchema.parse(out);
  },

  async estimateMeal(photo, hint, ctx): Promise<MealEstimate> {
    const where = ctx ? `The user lives in ${[ctx.profile.region, ctx.profile.country].filter(Boolean).join(", ")}; expect regional dishes and home-style portions.` : "";
    const out = await parse(AiMealEstimate, {
      system: `${SAFETY}\nYou estimate the nutrition of meals from photos. Identify each dish, estimate the portion, and give realistic calories and macros including cooking oil. ${where}`,
      content: [
        fileBlock(photo),
        { type: "text", text: hint ? `The user describes it as: ${hint}` : "Estimate this meal." },
      ],
      effort: "low",
      maxTokens: 8000,
    });
    return MealEstimateSchema.parse(out);
  },

  async generatePlan(ctx, request): Promise<MealPlan> {
    const out = await parse(AiMealPlan, {
      system: `${SAFETY}\nYou create practical 7-day meal plans with breakfast, lunch, snack and dinner.
- Use dishes people in the user's region actually cook and eat, made from ingredients that are locally available and in season, at everyday prices.
- Each day's total must be within 10% of the daily calorie target, and close to the macro targets.
- Follow every dietary constraint from the blood report.
- Give realistic home portions, and in "why" say in one short sentence how the dish fits this user.`,
      content: [
        {
          type: "text",
          text: `User profile:\n${contextToPrompt(ctx)}\n\n${request ? `Extra request: ${request}` : "Create this week's plan."}`,
        },
      ],
      effort: "high",
      maxTokens: 32000,
    });
    return MealPlanSchema.parse(out);
  },

  async *companionReply(ctx: UserContext, history: ChatTurn[]) {
    const stream = getClient().beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: `${SAFETY}
You are the user's friendly daily food companion: warm, encouraging and practical, like a supportive friend who knows nutrition.
Keep replies short (2-5 sentences) unless asked for more. Suggest specific regional dishes and swaps. Celebrate progress; never shame.

What you know about the user (from the app, current as of now):
${contextToPrompt(ctx)}`,
      messages: history.map((t) => ({ role: t.role, content: t.content })),
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield event.delta.text;
      }
    }
    checkStop(await stream.finalMessage());
  },
};
