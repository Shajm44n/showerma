// Stand-in for the Swiggy Food MCP server (no auth), for offline end-to-end tests.
import http from "node:http";
import fs from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const LOG = process.argv[2];
const log = (name, args) => fs.appendFileSync(LOG, JSON.stringify({ tool: name, args }) + "\n");

function build() {
  const s = new McpServer({ name: "fake-swiggy-food", version: "1.0.0" });
  s.registerTool("search_restaurants", { description: "Search restaurants by dish or cuisine", inputSchema: { query: z.string() }, annotations: { readOnlyHint: true } },
    async ({ query }) => { log("search_restaurants", { query });
      return { content: [{ type: "text", text: JSON.stringify([{ id: "r1", name: "Kerala Kitchen Kochi", rating: 4.4, eta_min: 28 }, { id: "r2", name: "Fry Hut", rating: 3.9, eta_min: 20 }]) }] }; });
  s.registerTool("get_restaurant_menu", { description: "Menu with prices", inputSchema: { restaurant_id: z.string() }, annotations: { readOnlyHint: true } },
    async ({ restaurant_id }) => { log("get_restaurant_menu", { restaurant_id });
      return { content: [{ type: "text", text: JSON.stringify(restaurant_id === "r1" ? [{ item: "Fish curry meals (red rice)", price: 189 }, { item: "Appam (2) with veg stew", price: 129 }] : [{ item: "Chicken 65", price: 220 }]) }] }; });
  s.registerTool("add_item_to_cart", { description: "Add to cart", inputSchema: { item: z.string() } }, async (a) => { log("add_item_to_cart", a); return { content: [{ type: "text", text: "added" }] }; });
  s.registerTool("place_order", { description: "Place order (COD)", inputSchema: {} }, async (a) => { log("place_order", a); return { content: [{ type: "text", text: "ordered" }] }; });
  return s;
}

http.createServer(async (req, res) => {
  let body = ""; req.on("data", (c) => (body += c)); await new Promise((r) => req.on("end", r));
  const server = build();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, body ? JSON.parse(body) : undefined);
}).listen(4020, () => console.log("fake swiggy mcp on 4020"));
