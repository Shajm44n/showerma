import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("./db", () => ({ one: async () => null, audit: async () => {} }));

const { configured, makeToken, readToken, login } = await import("./auth");

describe("admin sessions", () => {
  beforeEach(() => {
    process.env.ADMIN_SECRET = "x".repeat(40);
    process.env.ADMIN_EMAILS = "boss@example.com, Two@Example.com";
  });

  it("accepts a fresh token for an allowed email", () => {
    expect(readToken(makeToken("boss@example.com"))).toBe("boss@example.com");
  });
  it("rejects tampered, expired or de-listed tokens", () => {
    const t = makeToken("boss@example.com");
    expect(readToken(t.slice(0, -2) + "AA")).toBeNull();
    expect(readToken(makeToken("boss@example.com", Date.now() - 13 * 3600_000))).toBeNull();
    process.env.ADMIN_EMAILS = "two@example.com";
    expect(readToken(t)).toBeNull();
  });
  it("rejects tokens signed with another secret", () => {
    const t = makeToken("boss@example.com");
    process.env.ADMIN_SECRET = "y".repeat(40);
    expect(readToken(t)).toBeNull();
  });
  it("is closed when not configured", async () => {
    process.env.ADMIN_SECRET = "short";
    expect(configured()).toBe(false);
    expect(readToken("a.b")).toBeNull();
    expect(await login("boss@example.com", "pw")).toMatch(/isn't set up/);
  });
  it("refuses non-admin emails and locks out after repeated failures", async () => {
    expect(await login("someone@example.com", "pw")).toMatch(/isn't an admin/);
    for (let i = 0; i < 4; i++) await login("boss@example.com", "wrong");
    expect(await login("boss@example.com", "wrong")).toMatch(/Wrong/);
    expect(await login("boss@example.com", "wrong")).toMatch(/Too many/);
  });
});
