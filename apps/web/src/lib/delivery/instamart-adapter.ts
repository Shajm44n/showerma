/**
 * Maps FitEat's grocery actions onto Swiggy Instamart's MCP tools.
 *
 * Swiggy publishes the Instamart flow (search_products → update_cart → get_cart → checkout) but
 * FitEat reads each tool's input schema at runtime instead of hard-coding field names, and
 * stops with a clear error when the schema can't be mapped. Pure functions, unit tested.
 *
 * Safety: FitEat never calls checkout/order/payment tools. The user places the order in the
 * Instamart app.
 */

export interface McpToolInfo {
  name: string;
  description?: string;
  inputSchema: { type?: string; properties?: Record<string, JsonSchema>; required?: string[] };
}
interface JsonSchema {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
}

export class InstamartAdapterError extends Error {}

/** Tools FitEat must never call, whatever the server offers. */
export const FORBIDDEN_TOOL = /(checkout|place|order|pay|cancel|coupon|delete_address|add_address)/i;

export type Role = "search" | "getCart" | "updateCart" | "clearCart" | "addresses";
const ROLE_PATTERNS: Record<Role, RegExp[]> = {
  search: [/^search_products$/i, /search.*(product|item|grocer)/i, /^search$/i],
  getCart: [/^get_cart$/i, /(get|view|fetch|show).*cart/i],
  updateCart: [/^update_cart$/i, /(update|set|add).*cart/i],
  clearCart: [/^clear_cart$/i, /(clear|empty).*cart/i],
  addresses: [/^get_addresses$/i, /(get|list|fetch).*address/i],
};

export function findTool(tools: McpToolInfo[], role: Role): McpToolInfo | null {
  for (const re of ROLE_PATTERNS[role]) {
    const t = tools.find((x) => re.test(x.name) && !FORBIDDEN_TOOL.test(x.name));
    if (t) return t;
  }
  return null;
}

/** Synonyms for the values FitEat supplies, matched against schema property names. */
const SYNONYMS: Record<string, string[]> = {
  query: ["query", "q", "search_query", "searchQuery", "keyword", "keywords", "search_term", "searchTerm", "term", "text"],
  addressId: ["addressId", "address_id", "addressID", "selectedAddressId", "selected_address_id"],
  items: ["items", "cartItems", "cart_items", "products", "line_items", "lineItems"],
  id: ["spinId", "spin_id", "variantId", "variant_id", "skuId", "sku_id", "itemId", "item_id", "productId", "product_id", "id"],
  quantity: ["quantity", "qty", "count", "units"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function propFor(props: Record<string, JsonSchema>, value: string): string | null {
  const names = Object.keys(props);
  for (const syn of SYNONYMS[value] ?? [value]) {
    const hit = names.find((n) => norm(n) === norm(syn));
    if (hit) return hit;
  }
  return null;
}

/**
 * Builds tool arguments from FitEat values. Throws when a required property has no value,
 * so a changed Instamart schema fails loudly instead of sending wrong data.
 */
export function buildArgs(tool: McpToolInfo, values: Partial<Record<"query" | "addressId", string>> & { items?: CartLine[] }): Record<string, unknown> {
  const props = tool.inputSchema.properties ?? {};
  const args: Record<string, unknown> = {};
  for (const key of ["query", "addressId"] as const) {
    const v = values[key];
    const prop = propFor(props, key);
    if (v !== undefined && prop) args[prop] = v;
  }
  if (values.items) {
    const prop = propFor(props, "items");
    if (!prop) throw new InstamartAdapterError(`${tool.name}: no items field in its input schema.`);
    const itemProps = props[prop]?.items?.properties ?? {};
    const idProp = propFor(itemProps, "id");
    const qtyProp = propFor(itemProps, "quantity");
    if (!idProp || !qtyProp) throw new InstamartAdapterError(`${tool.name}: can't find the product id / quantity fields for cart items.`);
    args[prop] = values.items.map((l) => ({ [idProp]: l.id, [qtyProp]: l.quantity }));
  }
  const missing = (tool.inputSchema.required ?? []).filter((r) => !(r in args));
  if (missing.length) throw new InstamartAdapterError(`${tool.name} needs ${missing.join(", ")}, which FitEat doesn't know how to fill.`);
  return args;
}

// ---------------------------------------------------------------------------
// Parsing tool output (JSON text, any nesting)

export interface Product {
  id: string;
  name: string;
  pack: string | null;
  price: number;
  inStock: boolean;
}
export interface CartLine {
  id: string;
  quantity: number;
  name?: string;
  price?: number;
}
export interface Address {
  id: string;
  label: string;
}

const pick = (o: Record<string, unknown>, keys: string[]): unknown => {
  for (const k of Object.keys(o)) if (keys.some((x) => norm(x) === norm(k))) return o[k];
  return undefined;
};
const NAME = ["name", "displayName", "display_name", "productName", "product_name", "title", "itemName", "item_name"];
const PRICE = ["offerPrice", "offer_price", "sellingPrice", "selling_price", "finalPrice", "final_price", "price", "discountedPrice", "discounted_price", "mrp"];
const PACK = ["packSize", "pack_size", "weight", "quantityLabel", "quantity_label", "unit", "size", "variantName", "variant_name"];
const STOCK = ["inStock", "in_stock", "available", "isAvailable", "is_available"];
const VARIANTS = ["variations", "variants", "variantList", "variant_list", "skus"];

function toNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && /^\s*₹?\s*\d+(\.\d+)?\s*$/.test(v)) return Number(v.replace(/[₹\s]/g, ""));
  if (v && typeof v === "object") {
    // e.g. { price: { offerPrice: 45, mrp: 50 } } or { offer_price: { units: 45 } }
    const o = v as Record<string, unknown>;
    return toNumber(pick(o, ["offerPrice", "offer_price", "value", "units", "amount", "price"]));
  }
  return null;
}
/** Pack size text; some APIs put "5 kg" in a quantity field. */
function packOf(o: Record<string, unknown>): string | null {
  const v = pick(o, PACK);
  if (typeof v === "string" || typeof v === "number") return String(v);
  const q = pick(o, ["quantity", "qty"]);
  return typeof q === "string" && /[a-z]/i.test(q) ? q : null;
}
const idOf = (o: Record<string, unknown>) => {
  const v = pick(o, SYNONYMS.id!);
  return typeof v === "string" || typeof v === "number" ? String(v) : null;
};

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/[[{][\s\S]*[\]}]/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

function walk(v: unknown, visit: (o: Record<string, unknown>) => boolean) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, visit));
  else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (visit(o)) return;
    Object.values(o).forEach((x) => walk(x, visit));
  }
}

/** Products (one per variant) from search output. */
export function parseProducts(text: string): Product[] {
  const out: Product[] = [];
  walk(parseJson(text), (o) => {
    const name = pick(o, NAME);
    if (typeof name !== "string") return false;
    const variants = pick(o, VARIANTS);
    if (Array.isArray(variants) && variants.length) {
      for (const v of variants) {
        if (!v || typeof v !== "object") continue;
        const vo = v as Record<string, unknown>;
        const id = idOf(vo);
        const price = toNumber(pick(vo, PRICE));
        if (!id || price === null) continue;
        const vname = pick(vo, NAME);
        out.push({
          id,
          name: typeof vname === "string" && vname !== name && !vname.startsWith(name) ? `${name} ${vname}` : typeof vname === "string" ? vname : name,
          pack: packOf(vo),
          price,
          inStock: pick(vo, STOCK) !== false,
        });
      }
      return true;
    }
    const id = idOf(o);
    const price = toNumber(pick(o, PRICE));
    if (!id || price === null) return false;
    out.push({ id, name, pack: packOf(o), price, inStock: pick(o, STOCK) !== false });
    return true;
  });
  const seen = new Set<string>();
  return out.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

/** Cart lines (id + quantity) from get_cart output. */
export function parseCart(text: string): CartLine[] {
  const out: CartLine[] = [];
  walk(parseJson(text), (o) => {
    const id = idOf(o);
    const qty = toNumber(pick(o, SYNONYMS.quantity!));
    if (!id || qty === null || qty <= 0) return false;
    const name = pick(o, NAME);
    out.push({ id, quantity: qty, name: typeof name === "string" ? name : undefined, price: toNumber(pick(o, PRICE)) ?? undefined });
    return true;
  });
  return out;
}

/** Saved delivery addresses from the address tool. */
export function parseAddresses(text: string): Address[] {
  const out: Address[] = [];
  walk(parseJson(text), (o) => {
    const id = pick(o, ["addressId", "address_id", "id"]);
    const label = pick(o, ["annotation", "label", "tag", "name"]);
    const line = pick(o, ["address", "addressLine", "address_line", "displayAddress", "display_address", "formattedAddress", "formatted_address", "area", "locality"]);
    if ((typeof id !== "string" && typeof id !== "number") || (typeof label !== "string" && typeof line !== "string")) return false;
    out.push({ id: String(id), label: [label, line].filter((x) => typeof x === "string" && x).join(" · ") });
    return true;
  });
  return out;
}

/**
 * update_cart replaces the whole cart, so FitEat sends what is already there plus the new
 * selection. For a product already in the cart, the new quantity is added to the old one.
 */
export function mergeCart(existing: CartLine[], add: CartLine[]): CartLine[] {
  const map = new Map<string, CartLine>();
  for (const l of existing) map.set(l.id, { id: l.id, quantity: l.quantity });
  for (const l of add) {
    const cur = map.get(l.id);
    map.set(l.id, { id: l.id, quantity: (cur?.quantity ?? 0) + l.quantity });
  }
  return [...map.values()];
}

/** Product names that mention one of the user's allergies. */
export function allergenHits(productName: string, allergies: string[]): string[] {
  const n = productName.toLowerCase();
  return allergies.filter((a) => a.trim() && n.includes(a.trim().toLowerCase()));
}

/** Never put these in a health app's cart. */
export const EXCLUDED_PRODUCT = /\b(beer|wine|whisky|whiskey|vodka|rum|gin|liquor|alcohol|cigarette|tobacco|gutkha|pan masala|hookah|vape)\b/i;
