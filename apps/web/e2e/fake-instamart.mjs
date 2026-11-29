// Stand-in for the Swiggy Instamart MCP server (no auth), for offline end-to-end tests.
// Logs every tool call so the test can prove FitEat never calls checkout.
import http from "node:http";
import fs from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const LOG = process.argv[2];
const log = (tool, args) => fs.appendFileSync(LOG, JSON.stringify({ tool, args }) + "\n");
const text = (o) => ({ content: [{ type: "text", text: JSON.stringify(o) }] });

const CATALOG = [
  { productId: "p-rice", displayName: "Double Horse Matta Rice", keywords: "matta rice", variations: [{ spinId: "v-rice-5", quantity: "5 kg", price: { offerPrice: 340, mrp: 380 } }, { spinId: "v-rice-1", quantity: "1 kg", price: { offerPrice: 74, mrp: 80 } }] },
  { productId: "p-rice2", displayName: "India Gate Basmati Rice", keywords: "rice", variations: [{ spinId: "v-basmati", quantity: "1 kg", price: { offerPrice: 160 } }] },
  { productId: "p-puttu", displayName: "Brahmins Puttu Podi", keywords: "puttu podi rice flour", variations: [{ spinId: "v-puttu", quantity: "1 kg", price: { offerPrice: 68 } }] },
  { productId: "p-chana", displayName: "Tata Sampann Kala Chana", keywords: "black chana kadala", variations: [{ spinId: "v-chana", quantity: "500 g", price: { offerPrice: 62 } }] },
  { productId: "p-gram", displayName: "Fresho Green Gram (Cherupayar)", keywords: "green gram cherupayar moong", variations: [{ spinId: "v-gram", quantity: "500 g", price: { offerPrice: 71 } }] },
  { productId: "p-banana", displayName: "Fresh Nendran Banana", keywords: "nendran robusta banana", variations: [{ spinId: "v-banana", quantity: "1 kg", price: { offerPrice: 69 } }] },
  { productId: "p-mathi", displayName: "Fresh Sardine (Mathi), cleaned", keywords: "mathi sardine", variations: [{ spinId: "v-mathi", quantity: "500 g", price: { offerPrice: 129 } }] },
  { productId: "p-eggs", displayName: "Farm Fresh Eggs", keywords: "eggs", variations: [{ spinId: "v-eggs", quantity: "12 pcs", price: { offerPrice: 92 } }] },
  { productId: "p-coconut", displayName: "Fresh Coconut", keywords: "coconut", variations: [{ spinId: "v-coconut", quantity: "1 pc", price: { offerPrice: 38 } }] },
  { productId: "p-chikki", displayName: "Peanut Chikki Coconut Bar", keywords: "coconut", variations: [{ spinId: "v-chikki", quantity: "100 g", price: { offerPrice: 20 } }] },
  { productId: "p-beer", displayName: "Coconut Beer Craft", keywords: "coconut", variations: [{ spinId: "v-beer", quantity: "330 ml", price: { offerPrice: 15 } }] },
  { productId: "p-oil", displayName: "KLF Coconad Coconut Oil", keywords: "coconut oil", variations: [{ spinId: "v-oil", quantity: "500 ml", price: { offerPrice: 155 } }] },
];

// One cart for the fake account (pre-filled with an item the user added themselves).
let cart = [{ spinId: "v-coffee", name: "Bru Instant Coffee", quantity: 1, price: 120 }];
const priceOf = (id) => CATALOG.flatMap((p) => p.variations.map((v) => ({ ...v, name: p.displayName }))).find((v) => v.spinId === id);

function build() {
  const s = new McpServer({ name: "fake-swiggy-instamart", version: "1.0.0" });
  s.registerTool("get_addresses", { description: "Saved addresses", inputSchema: {}, annotations: { readOnlyHint: true } }, async () => {
    log("get_addresses", {});
    return text({ addresses: [{ id: "addr-home", annotation: "Home", address: "Kakkanad, Kochi" }, { id: "addr-office", annotation: "Office", address: "Infopark, Kochi" }] });
  });
  s.registerTool("search_products", { description: "Search Instamart products", inputSchema: { query: z.string(), addressId: z.string() }, annotations: { readOnlyHint: true } }, async (a) => {
    log("search_products", a);
    const words = a.query.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
    const hits = CATALOG.filter((p) => words.some((w) => p.keywords.includes(w) || p.displayName.toLowerCase().includes(w)));
    return text({ data: { products: hits.map(({ keywords, ...p }) => p) } });
  });
  s.registerTool("get_cart", { description: "Current cart", inputSchema: { addressId: z.string().optional() }, annotations: { readOnlyHint: true } }, async (a) => {
    log("get_cart", a);
    return text({ cart: { items: cart } });
  });
  s.registerTool(
    "update_cart",
    { description: "Replace the cart with these items", inputSchema: { selectedAddressId: z.string().optional(), items: z.array(z.object({ spinId: z.string(), quantity: z.number() })) } },
    async (a) => {
      log("update_cart", a);
      cart = a.items.map((i) => {
        const p = priceOf(i.spinId);
        return { spinId: i.spinId, name: p?.name ?? (i.spinId === "v-coffee" ? "Bru Instant Coffee" : i.spinId), quantity: i.quantity, price: p?.price.offerPrice ?? 120 };
      });
      return text({ ok: true, itemCount: cart.length });
    },
  );
  s.registerTool("clear_cart", { description: "Empty the cart", inputSchema: {} }, async () => { log("clear_cart", {}); cart = []; return text({ ok: true }); });
  s.registerTool("checkout", { description: "Place the order (COD)", inputSchema: { addressId: z.string().optional() } }, async (a) => { log("checkout", a); return text({ orderId: "SHOULD-NEVER-HAPPEN" }); });
  return s;
}

http.createServer(async (req, res) => {
  let body = ""; req.on("data", (c) => (body += c)); await new Promise((r) => req.on("end", r));
  const server = build();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, body ? JSON.parse(body) : undefined);
}).listen(4030, () => console.log("fake instamart mcp on 4030"));
