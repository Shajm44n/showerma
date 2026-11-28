import { describe, expect, it } from "vitest";
import type { GroceryItem, GroceryList } from "./schemas";
import { itemsForShop, listTotal, matchItem, shopMessage, storeQuery, toBuy, whatsappLink, whatsappNumber } from "./shopping";

const item = (name: string, section: GroceryItem["section"], cost: number | null, found: GroceryItem["found"] = null): GroceryItem => ({
  name,
  quantity: "1 kg",
  section,
  estimatedCost: cost,
  whereToBuy: null,
  found,
});
const list: GroceryList = {
  items: [item("Matta rice", "grains", 180), item("Kadala (black chana)", "pulses", 55), item("Sardine (mathi)", "fish_meat_eggs", 200), item("Cabbage", "vegetables", 40)],
  totalEstimatedCost: 475,
  tips: [],
};

describe("shopping", () => {
  it("drops pantry items, case-insensitively", () => {
    expect(toBuy(list, ["matta rice "]).map((i) => i.name)).toEqual(["Kadala (black chana)", "Sardine (mathi)", "Cabbage"]);
  });

  it("totals with real store prices when found", () => {
    const items = [item("Rice", "grains", 180, { product: "Matta rice 1kg", price: 150, source: "instamart", url: null }), item("Dal", "pulses", 60)];
    expect(listTotal(items)).toBe(210);
  });

  it("normalises Indian WhatsApp numbers", () => {
    expect(whatsappNumber("98470 12345")).toBe("919847012345");
    expect(whatsappNumber("+91 98470-12345")).toBe("919847012345");
    expect(whatsappNumber("09847012345")).toBe("919847012345");
    expect(whatsappNumber("12345")).toBeNull();
    expect(whatsappLink("9847012345", "hi")).toBe("https://wa.me/919847012345?text=hi");
  });

  it("sends each shop only what it sells", () => {
    expect(itemsForShop(list.items, "fish").map((i) => i.name)).toEqual(["Sardine (mathi)"]);
    expect(itemsForShop(list.items, "kirana").map((i) => i.name)).toEqual(["Matta rice", "Kadala (black chana)"]);
  });

  it("writes the message in English or Malayalam", () => {
    const en = shopMessage(list.items.slice(0, 2), { lang: "en", customer: "Meera", shopName: "Ravi Stores" });
    expect(en).toContain("Hello Ravi Stores, this is Meera.");
    expect(en).toContain("1. Matta rice - 1 kg");
    const ml = shopMessage(list.items.slice(0, 1), { lang: "ml", customer: "Meera" });
    expect(ml).toContain("നമസ്കാരം");
    expect(ml).toContain("1. Matta rice - 1 kg");
  });

  it("builds store search text and matches store products back", () => {
    expect(storeQuery("Kadala (black chana)")).toBe("black chana");
    expect(storeQuery("Matta rice")).toBe("Matta rice");
    expect(matchItem(list.items, "black chana")).toBe(1);
    expect(matchItem(list.items, "matta rice")).toBe(0);
    expect(matchItem(list.items, "paneer")).toBe(-1);
  });
});
