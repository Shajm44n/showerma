import type { GroceryItem, GroceryList, GrocerySection } from "./schemas";

/**
 * Turning the weekly grocery list into something people can actually buy from: pantry
 * filtering, totals, WhatsApp messages to a local shop, and store search links.
 */

export const SHOP_KINDS = {
  kirana: { label: "Kirana / provision store", ml: "പലചരക്ക് കട", sections: ["grains", "pulses", "spices_oil", "dairy", "other"] },
  vegetables: { label: "Vegetables & fruits", ml: "പച്ചക്കറി കട", sections: ["vegetables", "fruits"] },
  fish: { label: "Fish / meat shop", ml: "മീൻ / ഇറച്ചി കട", sections: ["fish_meat_eggs"] },
  supermarket: { label: "Supermarket (everything)", ml: "സൂപ്പർമാർക്കറ്റ്", sections: ["vegetables", "fruits", "grains", "pulses", "fish_meat_eggs", "dairy", "spices_oil", "other"] },
} as const satisfies Record<string, { label: string; ml: string; sections: readonly GrocerySection[] }>;
export type ShopKind = keyof typeof SHOP_KINDS;

export const pantryKey = (name: string) => name.trim().toLowerCase();

/** Items still to buy (not marked "already have"). */
export function toBuy(list: GroceryList, pantry: Iterable<string>): GroceryItem[] {
  const have = new Set([...pantry].map(pantryKey));
  return list.items.filter((i) => !have.has(pantryKey(i.name)));
}

/** Best known price for an item: a real store price if found, else the estimate. */
export const itemPrice = (i: GroceryItem): number | null => i.found?.price ?? i.estimatedCost;

export function listTotal(items: GroceryItem[]): number {
  return Math.round(items.reduce((s, i) => s + (itemPrice(i) ?? 0), 0));
}

/** Indian mobile numbers to wa.me format: digits only, 91 prefix for 10-digit numbers. */
export function whatsappNumber(phone: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/** A polite order message for a local shop, in English or Malayalam. */
export function shopMessage(items: GroceryItem[], opts: { lang: "en" | "ml"; customer: string; shopName?: string }): string {
  const lines = items.map((i, n) => `${n + 1}. ${i.name} - ${i.quantity}`);
  if (opts.lang === "ml") {
    return [
      `നമസ്കാരം${opts.shopName ? ` ${opts.shopName}` : ""}, ${opts.customer} ആണ്.`,
      "ഈ സാധനങ്ങൾ വേണം:",
      ...lines,
      "ആകെ തുകയും എപ്പോൾ എടുക്കാം / ഡെലിവറി ചെയ്യാമോ എന്നും അറിയിക്കാമോ? നന്ദി!",
    ].join("\n");
  }
  return [
    `Hello${opts.shopName ? ` ${opts.shopName}` : ""}, this is ${opts.customer}.`,
    "Could I please get these items:",
    ...lines,
    "Please tell me the total and when I can pick them up or if you can deliver. Thank you!",
  ].join("\n");
}

/** Items a given kind of shop usually sells. */
export function itemsForShop(items: GroceryItem[], kind: ShopKind): GroceryItem[] {
  const sections: readonly GrocerySection[] = SHOP_KINDS[kind].sections;
  return items.filter((i) => sections.includes(i.section));
}

export function whatsappLink(phone: string | null, text: string): string {
  const n = phone ? whatsappNumber(phone) : null;
  return `https://wa.me/${n ?? ""}?text=${encodeURIComponent(text)}`;
}

/**
 * Store search pages (opened in the browser or app; no automation). URL formats (not verified from the build environment) are public
 * search pages and may change; update them here.
 */
export const STORES = {
  instamart: { name: "Swiggy Instamart", search: (q: string) => `https://www.swiggy.com/instamart/search?query=${encodeURIComponent(q)}` },
  blinkit: { name: "Blinkit", search: (q: string) => `https://blinkit.com/s/?q=${encodeURIComponent(q)}` },
  zepto: { name: "Zepto", search: (q: string) => `https://www.zeptonow.com/search?query=${encodeURIComponent(q)}` },
  bigbasket: { name: "BigBasket", search: (q: string) => `https://www.bigbasket.com/ps/?q=${encodeURIComponent(q)}` },
} as const;
export type StoreId = keyof typeof STORES;

/** Search text for a store: the English part of names like "Kadala (black chana)". */
export function storeQuery(name: string): string {
  const inBrackets = name.match(/\(([^)]+)\)/)?.[1];
  return (inBrackets && /[a-z]/i.test(inBrackets) ? inBrackets : name.replace(/\([^)]*\)/g, "")).trim();
}

/** Match a store product back to a list item by name (case-insensitive, either way round). */
export function matchItem(items: GroceryItem[], name: string): number {
  const n = pantryKey(name);
  const exact = items.findIndex((i) => pantryKey(i.name) === n);
  if (exact >= 0) return exact;
  return items.findIndex((i) => {
    const k = pantryKey(i.name);
    const q = pantryKey(storeQuery(i.name));
    return k.includes(n) || n.includes(k) || (q.length > 2 && (n.includes(q) || q.includes(n)));
  });
}
