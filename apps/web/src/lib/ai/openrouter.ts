import {
  FoodAdviceSchema,
  type FoodAdvice,
  GroceryListSchema,
  RecipeSchema,
  type Recipe,
  type GroceryList,
  DeliveryResultSchema,
  DeliverySuggestionSchema,
  LabReportSchema,
  MealEstimateSchema,
  MealPlanSchema,
  type DeliveryResult,
  type LabReport,
  type MealEstimate,
  type MealPlan,
} from "@fiteat/core";
import { z } from "zod";
import type { UserContext } from "../context";
import {
  AiDeliveryResult,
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
  DELIVERY_FINAL,
  deliverySystem,
  deliveryUser,
  LAB_SYSTEM,
  LAB_USER,
  mealSystem,
  mealUser,
  PLAN_SYSTEM,
  planUser,
} from "./prompts";
import { AIError, type AIProvider, type ChatTurn, type FileInput } from "./types";

/**
 * OpenRouter provider using the Responses API (https://openrouter.ai/docs/api_reference/responses/overview).
 *
 * Defaults to free models. `models` is a priority list: OpenRouter falls through to the next
 * model when one is down or rate-limited, and `openrouter/free` picks any free model that
 * supports the request's features. Override with OPENROUTER_VISION_MODELS / OPENROUTER_TEXT_MODELS
 * (comma separated) when the free line-up changes.
 */

const DEFAULT_VISION_MODELS = ["nvidia/nemotron-3.5-super-vl:free", "google/gemma-4-31b-it:free", "openrouter/free"];
const DEFAULT_TEXT_MODELS = ["nvidia/nemotron-3.5-super-vl:free", "google/gemma-4-31b-it:free", "openrouter/free"];

const list = (v: string | undefined, fallback: string[]) => {
  const items = (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return items.length ? items : fallback;
};

export const openRouterConfig = () => ({
  baseUrl: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY ?? "",
  visionModels: list(process.env.OPENROUTER_VISION_MODELS, DEFAULT_VISION_MODELS),
  textModels: list(process.env.OPENROUTER_TEXT_MODELS, DEFAULT_TEXT_MODELS),
});

type InputPart =
  | { type: "input_text"; text: string }
  | { type: "input_image"; image_url: string; detail: "auto" }
  | { type: "input_file"; filename: string; file_data: string };

interface InputMessage {
  role: "system" | "user" | "assistant";
  content: string | InputPart[];
}

function filePart(file: FileInput): InputPart {
  const dataUrl = `data:${file.mediaType};base64,${file.base64}`;
  return file.mediaType === "application/pdf"
    ? { type: "input_file", filename: "report.pdf", file_data: dataUrl }
    : { type: "input_image", image_url: dataUrl, detail: "auto" };
}

/** Free PDF parsing (Cloudflare Workers AI). Without it OpenRouter may fall back to paid OCR. */
const PDF_PLUGIN = [{ id: "file-parser", pdf: { engine: "cloudflare-ai" } }];

/** Strict-mode JSON schema from a zod schema: every property required, no extra properties. */
export function strictJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-7" }) as Record<string, unknown>;
  delete json.$schema;
  const visit = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    const obj = node as Record<string, unknown>;
    if (obj.type === "object" && obj.properties && typeof obj.properties === "object") {
      obj.additionalProperties = false;
      obj.required = Object.keys(obj.properties);
    }
    Object.values(obj).forEach(visit);
  };
  visit(json);
  return json;
}

/** Pulls a JSON object out of model text (handles ```json fences and surrounding prose). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced?.[1] ?? text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new AIError("The AI did not return any data. Please try again.");
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new AIError("The AI returned malformed data. Please try again.");
  }
}

function headers(apiKey: string) {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-Title": "FitEat",
  };
}

async function httpError(res: Response): Promise<AIError> {
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  const detail = body.error?.message ? ` (${body.error.message})` : "";
  if (res.status === 401) return new AIError("The OpenRouter API key is missing or invalid.");
  if (res.status === 402) return new AIError("OpenRouter says this request needs credits. Check the configured models are free.");
  if (res.status === 429)
    return new AIError("The free AI limit was reached (OpenRouter allows a limited number of free requests per day). Please try again later.");
  return new AIError(`The AI service returned an error ${res.status}${detail}.`);
}

interface ResponsesResult {
  status?: string;
  error?: { message?: string } | null;
  incomplete_details?: { reason?: string } | null;
  output?: {
    type: string;
    content?: { type: string; text?: string }[];
    call_id?: string;
    name?: string;
    arguments?: string;
  }[];
}

/** Max tool-calling rounds per delivery search (each round is one OpenRouter request). */
const MAX_AGENT_STEPS = 5;

/** Keeps suggestions that pass the core schema; drops malformed ones instead of failing all. */
export function cleanDeliveryResult(raw: z.infer<typeof AiDeliveryResult>): DeliveryResult {
  const suggestions = raw.suggestions
    .map((s) => ({ ...s, area: s.area ?? null, dishes: s.dishes.map((d) => ({ ...d, quantity: Math.max(1, Math.round(d.quantity)) })) }))
    .flatMap((s) => {
      const r = DeliverySuggestionSchema.safeParse(s);
      return r.success ? [r.data] : [];
    });
  return DeliveryResultSchema.parse({ suggestions, notes: raw.notes });
}

export function outputText(data: ResponsesResult): string {
  if (data.error) {
    console.error(`[ai] OpenRouter error: ${data.error.message ?? "unknown"}`);
    throw new AIError("The AI couldn't answer just now. Please try again.");
  }
  const text = (data.output ?? [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text ?? "")
    .join("");
  if (!text && data.status === "incomplete") throw new AIError("The AI response was cut off. Please try again.");
  return text;
}

async function structured<S extends z.ZodType>(
  schema: S,
  name: string,
  opts: { system: string; parts: InputPart[] | string; models: string[]; pdf?: boolean; maxOutputTokens: number },
): Promise<z.infer<S>> {
  const cfg = openRouterConfig();
  if (!cfg.apiKey) throw new AIError("Our AI helper is taking a short break. Please try again in a little while.");
  const jsonSchema = strictJsonSchema(schema);
  const input: InputMessage[] = [
    {
      role: "system",
      content: `${opts.system}\n\nRespond with a single JSON object that matches this JSON schema, and nothing else:\n${JSON.stringify(jsonSchema)}`,
    },
    { role: "user", content: opts.parts },
  ];

  let lastError: unknown;
  // One retry: free models occasionally return invalid JSON.
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`${cfg.baseUrl}/responses`, {
      method: "POST",
      headers: headers(cfg.apiKey),
      signal: AbortSignal.timeout(240_000),
      body: JSON.stringify({
        models: opts.models,
        input,
        text: { format: { type: "json_schema", name, strict: true, schema: jsonSchema } },
        max_output_tokens: opts.maxOutputTokens,
        ...(opts.pdf ? { plugins: PDF_PLUGIN } : {}),
      }),
    });
    if (!res.ok) throw await httpError(res);
    try {
      const parsed = schema.safeParse(extractJson(outputText((await res.json()) as ResponsesResult)));
      if (parsed.success) return parsed.data;
      lastError = new AIError("The AI returned data in an unexpected format. Please try again.");
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

/** Parses an SSE stream from the Responses API and yields output text deltas. */
export async function* sseTextDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      // Skip blank lines, `event:` lines and comments such as ": OPENROUTER PROCESSING".
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      let event: { type?: string; delta?: string; error?: { message?: string }; response?: ResponsesResult };
      try {
        event = JSON.parse(data);
      } catch {
        continue;
      }
      if (event.type === "response.output_text.delta" && typeof event.delta === "string") yield event.delta;
      else if (event.type === "error" || event.type === "response.failed") {
        throw new AIError(event.error?.message ?? event.response?.error?.message ?? "The AI failed while replying.");
      }
    }
  }
}

export const openRouterProvider: AIProvider = {
  name: "openrouter",

  async extractLabReport(file): Promise<LabReport> {
    const out = await structured(AiLabReport, "lab_report", {
      system: LAB_SYSTEM,
      parts: [{ type: "input_text", text: LAB_USER }, filePart(file)],
      models: openRouterConfig().visionModels,
      pdf: file.mediaType === "application/pdf",
      maxOutputTokens: 8000,
    });
    return LabReportSchema.parse(out);
  },

  async estimateMeal(photo, hint, ctx): Promise<MealEstimate> {
    const out = await structured(AiMealEstimate, "meal_estimate", {
      system: mealSystem(ctx),
      parts: photo ? [{ type: "input_text", text: mealUser(hint) }, filePart(photo)] : mealUser(hint, false),
      models: photo ? openRouterConfig().visionModels : openRouterConfig().textModels,
      maxOutputTokens: 4000,
    });
    return MealEstimateSchema.parse(out);
  },

  async generatePlan(ctx, request): Promise<MealPlan> {
    const out = await structured(AiMealPlan, "meal_plan", {
      system: PLAN_SYSTEM,
      parts: [{ type: "input_text", text: planUser(ctx, request) }],
      models: openRouterConfig().textModels,
      maxOutputTokens: 16000,
    });
    return MealPlanSchema.parse(out);
  },

  async groceryList(ctx, plan): Promise<GroceryList> {
    const out = await structured(AiGroceryList, "grocery_list", {
      system: GROCERY_SYSTEM,
      parts: [{ type: "input_text", text: groceryUser(ctx, plan) }],
      models: openRouterConfig().textModels,
      maxOutputTokens: 8000,
    });
    return GroceryListSchema.parse(out);
  },

  async adviseFromImages(ctx, images, req): Promise<FoodAdvice> {
    const out = await structured(AiFoodAdvice, "food_advice", {
      system: ADVICE_SYSTEM,
      parts: [{ type: "input_text", text: adviceUser(ctx, req.slot, req.question) }, ...images.map(filePart)],
      models: openRouterConfig().visionModels,
      maxOutputTokens: 6000,
    });
    return FoodAdviceSchema.parse(out);
  },

  async chooseGroceryProducts(ctx, items) {
    const out = await structured(AiGroceryChoice, "grocery_choice", {
      system: GROCERY_CHOICE_SYSTEM,
      parts: [{ type: "input_text", text: groceryChoiceUser(ctx, items) }],
      models: openRouterConfig().textModels,
      maxOutputTokens: 6000,
    });
    return out.choices;
  },

  async recipe(ctx, meal): Promise<Recipe> {
    const out = await structured(AiRecipe, "recipe", {
      system: RECIPE_SYSTEM,
      parts: [{ type: "input_text", text: recipeUser(ctx, meal) }],
      models: openRouterConfig().textModels,
      maxOutputTokens: 6000,
    });
    return RecipeSchema.parse(out);
  },

  async *companionReply(ctx: UserContext, history: ChatTurn[]) {
    const cfg = openRouterConfig();
    if (!cfg.apiKey) throw new AIError("Our AI helper is taking a short break. Please try again in a little while.");
    const res = await fetch(`${cfg.baseUrl}/responses`, {
      method: "POST",
      headers: headers(cfg.apiKey),
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        models: cfg.textModels,
        stream: true,
        max_output_tokens: 1500,
        input: [
          { role: "system", content: companionSystem(ctx) },
          ...history.map((t) => ({ role: t.role, content: t.content })),
        ] satisfies InputMessage[],
      }),
    });
    if (!res.ok || !res.body) throw await httpError(res);
    yield* sseTextDeltas(res.body);
  },

  async suggestDelivery(ctx, tools, req): Promise<DeliveryResult> {
    const cfg = openRouterConfig();
    if (!cfg.apiKey) throw new AIError("Our AI helper is taking a short break. Please try again in a little while.");
    if (!tools.list.length) throw new AIError("The delivery app did not offer any search tools.");
    const fnTools = tools.list.map((t) => ({ type: "function", name: t.name, description: t.description, parameters: t.parameters }));
    const input: unknown[] = [
      { role: "system", content: deliverySystem(ctx) },
      { role: "user", content: deliveryUser(ctx, req.slot, req.craving) },
    ];
    const gathered: string[] = [];

    for (let step = 0; step < MAX_AGENT_STEPS; step++) {
      const res = await fetch(`${cfg.baseUrl}/responses`, {
        method: "POST",
        headers: headers(cfg.apiKey),
        signal: AbortSignal.timeout(90_000),
        body: JSON.stringify({ models: cfg.textModels, input, tools: fnTools, max_output_tokens: 4000 }),
      });
      if (!res.ok) throw await httpError(res);
      const data = (await res.json()) as ResponsesResult;
      if (data.error) {
    console.error(`[ai] OpenRouter error: ${data.error.message ?? "unknown"}`);
    throw new AIError("The AI couldn't answer just now. Please try again.");
  }
      const calls = (data.output ?? []).filter((o) => o.type === "function_call" && o.name && o.call_id);
      if (!calls.length) break;
      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.arguments || "{}");
        } catch {
          /* model sent invalid JSON: call with no arguments and let the tool report it */
        }
        let output: string;
        try {
          output = await tools.call(call.name!, args);
        } catch (err) {
          output = `Error: ${(err as Error).message}`;
        }
        input.push({ type: "function_call", call_id: call.call_id, name: call.name, arguments: call.arguments ?? "{}" });
        input.push({ type: "function_call_output", call_id: call.call_id, output });
        gathered.push(`### ${call.name}(${JSON.stringify(args)})\n${output}`);
      }
    }
    if (!gathered.length) throw new AIError("The AI did not search the delivery app. Please try again.");

    // Final answer as structured JSON from the gathered data only (works on models without tool+JSON support).
    const data = gathered.join("\n\n");
    const raw = await structured(AiDeliveryResult, "delivery_suggestions", {
      system: deliverySystem(ctx),
      parts: `${deliveryUser(ctx, req.slot, req.craving)}\n\nData from the delivery app:\n${data.length > 40000 ? data.slice(-40000) : data}\n\n${DELIVERY_FINAL}`,
      models: cfg.textModels,
      maxOutputTokens: 4000,
    });
    return cleanDeliveryResult(raw);
  },
};
