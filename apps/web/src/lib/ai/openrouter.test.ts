import { mealAllowances } from "@fiteat/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("../context", () => ({ contextToPrompt: () => "CTX" }));
vi.mock("../db", () => ({ db: {} }));

const { extractJson, openRouterProvider, outputText, sseTextDeltas, strictJsonSchema } = await import("./openrouter");
const { AIError } = await import("./types");

const ok = (text: string) =>
  new Response(
    JSON.stringify({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text }] }] }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );

const sse = (lines: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      const enc = new TextEncoder();
      // split mid-line to exercise buffering
      const all = lines.join("\n") + "\n";
      c.enqueue(enc.encode(all.slice(0, 7)));
      c.enqueue(enc.encode(all.slice(7)));
      c.close();
    },
  });

const meal = {
  title: "Idli sambar",
  confidence: "medium",
  notes: "",
  items: [{ name: "Idli", portion: "3", calories: 180, proteinG: 6, carbsG: 36, fatG: 1, fiberG: 2 }],
};

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  vi.stubEnv("OPENROUTER_VISION_MODELS", "");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("helpers", () => {
  it("makes a strict JSON schema", () => {
    const s = strictJsonSchema(z.object({ a: z.string(), b: z.object({ c: z.number().nullable() }) }));
    expect(s.$schema).toBeUndefined();
    expect(s.additionalProperties).toBe(false);
    expect(s.required).toEqual(["a", "b"]);
    const b = (s.properties as Record<string, Record<string, unknown>>).b!;
    expect(b.additionalProperties).toBe(false);
    expect(b.required).toEqual(["c"]);
  });

  it("extracts JSON from fenced or chatty output", () => {
    expect(extractJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Here: {"a":{"b":2}} done')).toEqual({ a: { b: 2 } });
    expect(() => extractJson("no json")).toThrow(AIError);
  });

  it("reads output_text and surfaces errors", () => {
    expect(outputText({ output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "hi" }] }] })).toBe("hi");
    expect(() => outputText({ error: { message: "boom" } })).toThrow(/couldn't answer just now|boom/);
    expect(() => outputText({ status: "incomplete", output: [] })).toThrow(/cut off/);
  });

  it("parses SSE deltas and skips keep-alive comments", async () => {
    const out: string[] = [];
    for await (const d of sseTextDeltas(
      sse([
        ": OPENROUTER PROCESSING",
        "",
        "event: response.output_text.delta",
        'data: {"type":"response.output_text.delta","delta":"Hel"}',
        'data: {"type":"response.output_text.delta","delta":"lo"}',
        'data: {"type":"response.completed"}',
        "data: [DONE]",
      ]),
    ))
      out.push(d);
    expect(out.join("")).toBe("Hello");
  });

  it("throws on stream errors", async () => {
    const run = async () => {
      for await (const _ of sseTextDeltas(sse(['data: {"type":"error","error":{"message":"rate limited"}}']))) void _;
    };
    await expect(run()).rejects.toThrow(/rate limited/);
  });
});

describe("provider", () => {
  it("sends a Responses API request with free model fallbacks and a JSON schema", async () => {
    fetchMock.mockResolvedValueOnce(ok(JSON.stringify(meal)));
    const est = await openRouterProvider.estimateMeal({ base64: "AAAA", mediaType: "image/jpeg" }, "idli", null);
    expect(est.title).toBe("Idli sambar");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://openrouter.ai/api/v1/responses");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body);
    expect(body.models.at(-1)).toBe("openrouter/free");
    expect(body.models.every((m: string) => m.endsWith(":free") || m === "openrouter/free")).toBe(true);
    expect(body.text.format).toMatchObject({ type: "json_schema", name: "meal_estimate", strict: true });
    expect(body.plugins).toBeUndefined();
    const user = body.input[1];
    expect(user.content[1]).toEqual({ type: "input_image", image_url: "data:image/jpeg;base64,AAAA", detail: "auto" });
  });

  it("sends PDFs as input_file with the free parser", async () => {
    fetchMock.mockResolvedValueOnce(ok(JSON.stringify({ takenOn: null, labName: null, markers: [] })));
    await openRouterProvider.extractLabReport({ base64: "JVBE", mediaType: "application/pdf" });
    const body = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(body.input[1].content[1]).toMatchObject({ type: "input_file", file_data: "data:application/pdf;base64,JVBE" });
    expect(body.plugins).toEqual([{ id: "file-parser", pdf: { engine: "cloudflare-ai" } }]);
  });

  it("retries once when the model returns invalid data", async () => {
    fetchMock.mockResolvedValueOnce(ok("I think it is idli")).mockResolvedValueOnce(ok(JSON.stringify(meal)));
    const est = await openRouterProvider.estimateMeal({ base64: "AAAA", mediaType: "image/png" }, undefined, null);
    expect(est.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("rejects out-of-range numbers via the core schema", async () => {
    const bad = { ...meal, items: [{ ...meal.items[0], calories: -5 }] };
    fetchMock.mockResolvedValue(ok(JSON.stringify(bad)));
    await expect(openRouterProvider.estimateMeal({ base64: "A", mediaType: "image/png" }, undefined, null)).rejects.toThrow();
  });

  it("maps rate limits and bad keys to friendly errors", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429 }));
    await expect(openRouterProvider.estimateMeal({ base64: "A", mediaType: "image/png" }, undefined, null)).rejects.toThrow(/free AI limit/);
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    await expect(openRouterProvider.estimateMeal({ base64: "A", mediaType: "image/png" }, undefined, null)).rejects.toThrow(/key/);
  });

  it("uses model overrides from the environment", async () => {
    vi.stubEnv("OPENROUTER_VISION_MODELS", "a/b:free, c/d:free");
    fetchMock.mockResolvedValueOnce(ok(JSON.stringify(meal)));
    await openRouterProvider.estimateMeal({ base64: "A", mediaType: "image/png" }, undefined, null);
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).models).toEqual(["a/b:free", "c/d:free"]);
  });

  it("fails clearly without an API key", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    await expect(openRouterProvider.estimateMeal({ base64: "A", mediaType: "image/png" }, undefined, null)).rejects.toThrow(/taking a short break/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("delivery agent", () => {
  const ctx = {
    profile: { allergies: [] },
    budget: { remaining: 300, currency: "INR" },
    allowances: mealAllowances({ targetCalories: 1800, dailyBudget: 400, meals: [] }),
  } as never;
  const suggestion = {
    restaurant: "Udupi Grand",
    dishes: [{ name: "Ragi dosa", quantity: 1, price: 120 }],
    totalPrice: 150,
    estimatedCalories: 350,
    estimatedProteinG: 9,
    estimatedCarbsG: 55,
    estimatedFatG: 9,
    deliveryTimeMin: 25,
    rating: 4.4,
    why: "Low GI",
    cautions: "",
  };
  const callItem = (name: string, args: object) =>
    new Response(
      JSON.stringify({ output: [{ type: "function_call", call_id: `c_${name}`, name, arguments: JSON.stringify(args) }] }),
      { status: 200 },
    );

  it("runs tools, then asks for a structured final answer from gathered data only", async () => {
    const calls: string[] = [];
    const tools = {
      provider: "swiggy" as const,
      list: [{ name: "search_restaurants", description: "Search", parameters: { type: "object", properties: { query: { type: "string" } } } }],
      call: vi.fn(async (name: string, args: Record<string, unknown>) => {
        calls.push(`${name}:${JSON.stringify(args)}`);
        return "Udupi Grand — Ragi dosa ₹120";
      }),
      close: async () => {},
    };
    fetchMock
      .mockResolvedValueOnce(callItem("search_restaurants", { query: "dosa" }))
      .mockResolvedValueOnce(ok("I found Udupi Grand."))
      .mockResolvedValueOnce(ok(JSON.stringify({ suggestions: [suggestion, { ...suggestion, dishes: [] }], notes: "" })));

    const res = await openRouterProvider.suggestDelivery(ctx, tools, { slot: "dinner", craving: "dosa" });
    expect(calls).toEqual(['search_restaurants:{"query":"dosa"}']);
    // malformed suggestion (no dishes) dropped, valid one kept
    expect(res.suggestions.map((s) => s.restaurant)).toEqual(["Udupi Grand"]);

    const first = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(first.tools[0]).toMatchObject({ type: "function", name: "search_restaurants" });
    const second = JSON.parse(fetchMock.mock.calls[1]![1].body);
    expect(second.input.slice(-2)).toEqual([
      { type: "function_call", call_id: "c_search_restaurants", name: "search_restaurants", arguments: '{"query":"dosa"}' },
      { type: "function_call_output", call_id: "c_search_restaurants", output: "Udupi Grand — Ragi dosa ₹120" },
    ]);
    const final = JSON.parse(fetchMock.mock.calls[2]![1].body);
    expect(final.tools).toBeUndefined();
    expect(final.text.format.name).toBe("delivery_suggestions");
    expect(final.input[1].content).toContain("Ragi dosa ₹120");
  });

  it("stops after a bounded number of tool rounds", async () => {
    const tools = {
      provider: "swiggy" as const,
      list: [{ name: "search_restaurants", description: "", parameters: { type: "object" } }],
      call: vi.fn(async () => "nothing"),
      close: async () => {},
    };
    fetchMock.mockImplementation(async (_u: string, init: { body: string }) =>
      JSON.parse(init.body).tools ? callItem("search_restaurants", {}) : ok(JSON.stringify({ suggestions: [], notes: "none" })),
    );
    const res = await openRouterProvider.suggestDelivery(ctx, tools, { slot: "lunch" });
    expect(tools.call).toHaveBeenCalledTimes(5);
    expect(res.notes).toBe("none");
  });

  it("fails clearly if the model never searches", async () => {
    const tools = { provider: "swiggy" as const, list: [{ name: "search", description: "", parameters: {} }], call: vi.fn(), close: async () => {} };
    fetchMock.mockResolvedValueOnce(ok("I can't help"));
    await expect(openRouterProvider.suggestDelivery(ctx, tools, { slot: "lunch" })).rejects.toThrow(/did not search/);
  });
});

describe("cleanDeliveryResult", () => {
  it("keeps suggestions whose optional area is missing", async () => {
    const { cleanDeliveryResult } = await import("./openrouter");
    const res = cleanDeliveryResult({
      notes: "",
      suggestions: [
        { restaurant: "A", dishes: [{ name: "Dosa", quantity: 1, price: 80 }], totalPrice: 100, estimatedCalories: 300, estimatedProteinG: 8, estimatedCarbsG: 50, estimatedFatG: 8, deliveryTimeMin: null, rating: null, why: "", cautions: "" },
      ],
    } as never);
    expect(res.suggestions[0]?.area).toBeNull();
  });
});
