import { describe, expect, it, vi } from "vitest";

vi.mock("../db", () => ({ db: {} }));
const { isReadOnlyTool } = await import("./client");

describe("isReadOnlyTool", () => {
  it.each([
    ["search_restaurants", true],
    ["get_restaurant_menu", true],
    ["search_dishes", true],
    ["get_restaurant_details", true],
    ["add_item_to_cart", false],
    ["update_cart", false],
    ["get_cart", false],
    ["place_order", false],
    ["get_order_history", false],
    ["track_order", false],
    ["apply_coupon", false],
    ["get_addresses", false],
    ["book_table", false],
    ["checkout", false],
  ])("%s → %s", (name, expected) => {
    expect(isReadOnlyTool({ name })).toBe(expected);
  });

  it("refuses destructive tools even with a harmless name", () => {
    expect(isReadOnlyTool({ name: "search", annotations: { destructiveHint: true } })).toBe(false);
  });

  it("refuses write-sounding names even if annotated read-only", () => {
    expect(isReadOnlyTool({ name: "place_order", annotations: { readOnlyHint: true } })).toBe(false);
  });
});
