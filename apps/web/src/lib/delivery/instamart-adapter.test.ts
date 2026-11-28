import { describe, expect, it } from "vitest";
import {
  allergenHits,
  buildArgs,
  EXCLUDED_PRODUCT,
  findTool,
  InstamartAdapterError,
  mergeCart,
  parseAddresses,
  parseCart,
  parseProducts,
  type McpToolInfo,
} from "./instamart-adapter";

const tools: McpToolInfo[] = [
  { name: "get_addresses", inputSchema: { type: "object", properties: {} } },
  { name: "search_products", inputSchema: { type: "object", properties: { query: { type: "string" }, addressId: { type: "string" } }, required: ["query", "addressId"] } },
  { name: "get_cart", inputSchema: { type: "object", properties: { addressId: { type: "string" } } } },
  {
    name: "update_cart",
    inputSchema: {
      type: "object",
      properties: { selectedAddressId: { type: "string" }, items: { type: "array", items: { type: "object", properties: { spinId: { type: "string" }, quantity: { type: "number" } } } } },
      required: ["items"],
    },
  },
  { name: "checkout", inputSchema: { type: "object", properties: {} } },
];

describe("instamart adapter", () => {
  it("finds tools by role and never picks checkout", () => {
    expect(findTool(tools, "search")?.name).toBe("search_products");
    expect(findTool(tools, "updateCart")?.name).toBe("update_cart");
    expect(findTool([{ name: "checkout_cart", inputSchema: {} }], "getCart")).toBeNull();
  });

  it("maps values onto the tool's own field names", () => {
    expect(buildArgs(tools[1]!, { query: "matta rice", addressId: "a1" })).toEqual({ query: "matta rice", addressId: "a1" });
    expect(buildArgs(tools[3]!, { addressId: "a1", items: [{ id: "v9", quantity: 2 }] })).toEqual({
      selectedAddressId: "a1",
      items: [{ spinId: "v9", quantity: 2 }],
    });
  });

  it("fails loudly when a required field can't be filled", () => {
    expect(() => buildArgs(tools[1]!, { query: "rice" })).toThrow(InstamartAdapterError);
    const odd: McpToolInfo = { name: "update_cart", inputSchema: { properties: { items: { type: "array", items: { properties: { foo: {} } } } } } };
    expect(() => buildArgs(odd, { items: [{ id: "1", quantity: 1 }] })).toThrow(/product id/);
  });

  it("parses products with variants and nested prices", () => {
    const text = JSON.stringify({
      data: {
        products: [
          { productId: "p1", displayName: "Double Horse Matta Rice", variations: [{ spinId: "v1", quantity: "5 kg", price: { offerPrice: 340, mrp: 380 }, inStock: true }, { spinId: "v2", quantity: "1 kg", price: { offerPrice: 74 } }] },
          { id: "p2", name: "Aashirvaad Atta", price: "₹ 62", packSize: "1 kg", available: false },
        ],
      },
    });
    expect(parseProducts(text)).toEqual([
      { id: "v1", name: "Double Horse Matta Rice", pack: "5 kg", price: 340, inStock: true },
      { id: "v2", name: "Double Horse Matta Rice", pack: "1 kg", price: 74, inStock: true },
      { id: "p2", name: "Aashirvaad Atta", pack: "1 kg", price: 62, inStock: false },
    ]);
  });

  it("parses carts and addresses, and tolerates prose around JSON", () => {
    expect(parseCart('Cart: {"items":[{"spinId":"v1","name":"Rice","quantity":1,"price":340}]}')).toEqual([{ id: "v1", quantity: 1, name: "Rice", price: 340 }]);
    expect(parseAddresses(JSON.stringify([{ id: "a1", annotation: "Home", address: "Kakkanad, Kochi" }]))).toEqual([{ id: "a1", label: "Home · Kakkanad, Kochi" }]);
    expect(parseProducts("no results")).toEqual([]);
  });

  it("merges the selection into the existing cart (update_cart replaces it)", () => {
    expect(mergeCart([{ id: "a", quantity: 1 }, { id: "b", quantity: 2 }], [{ id: "b", quantity: 1 }, { id: "c", quantity: 3 }])).toEqual([
      { id: "a", quantity: 1 },
      { id: "b", quantity: 3 },
      { id: "c", quantity: 3 },
    ]);
  });

  it("flags allergens and excludes alcohol/tobacco", () => {
    expect(allergenHits("Haldiram Peanut Chikki", ["peanut", "shellfish"])).toEqual(["peanut"]);
    expect(EXCLUDED_PRODUCT.test("Kingfisher Beer 650 ml")).toBe(true);
    expect(EXCLUDED_PRODUCT.test("Ginger 250 g")).toBe(false);
  });
});
