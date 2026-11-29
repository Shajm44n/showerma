import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("./db", () => ({ db: {} }));
vi.mock("./auth", () => ({ currentUserId: async () => null }));
const { EVENT_NAME, redact, routeKey } = await import("./track");

describe("usage tracking helpers", () => {
  it("groups routes with ids", () => {
    expect(routeKey("http://h/api/meals/cm3x9abcdefghijklmnopq?x=1")).toBe("/api/meals/:id");
    expect(routeKey("http://h/api/meals/estimate")).toBe("/api/meals/estimate");
  });
  it("redacts contact details only", () => {
    expect(redact("call 9847012345, mail x@y.in; ate 3 idli")).toBe("call [phone], mail [email]; ate 3 idli");
  });
  it("accepts only simple event names", () => {
    expect(EVENT_NAME.test("view")).toBe(true);
    expect(EVENT_NAME.test("meal.portion")).toBe(true);
    expect(EVENT_NAME.test("Meal Portion")).toBe(false);
    expect(EVENT_NAME.test("a.b.c.d")).toBe(false);
  });
});
