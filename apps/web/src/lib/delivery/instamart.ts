import { DeliveryNotConnectedError, openMcp, resultText } from "./client";
import {
  buildArgs,
  findTool,
  FORBIDDEN_TOOL,
  InstamartAdapterError,
  parseAddresses,
  parseCart,
  parseProducts,
  type Address,
  type CartLine,
  type McpToolInfo,
  type Product,
} from "./instamart-adapter";

export { DeliveryNotConnectedError, InstamartAdapterError };

/**
 * The user's Swiggy Instamart account, as FitEat may use it: read addresses, search products,
 * read the cart and replace the cart's contents. Checkout and payment tools are never called.
 */
export async function openInstamart(userId: string, origin: string) {
  const { client, tools: raw } = await openMcp(userId, "instamart", origin);
  const tools = raw as unknown as McpToolInfo[];
  const search = findTool(tools, "search");
  const getCart = findTool(tools, "getCart");
  const updateCart = findTool(tools, "updateCart");
  const addressTool = findTool(tools, "addresses");
  if (!search || !getCart || !updateCart) {
    await client.close();
    throw new InstamartAdapterError("Instamart's tools have changed (search or cart tools not found). Use the Claude option for now.");
  }

  async function call(tool: McpToolInfo, args: Record<string, unknown>): Promise<string> {
    if (FORBIDDEN_TOOL.test(tool.name)) throw new InstamartAdapterError(`FitEat never calls ${tool.name}.`);
    const res = await client.callTool({ name: tool.name, arguments: args });
    const text = resultText(res);
    if ((res as { isError?: boolean }).isError) throw new InstamartAdapterError(`Instamart: ${text.replace(/^Error:\s*/, "").slice(0, 300)}`);
    return text;
  }

  return {
    needsAddress: Boolean(search.inputSchema.required?.some((r) => /address/i.test(r)) || updateCart.inputSchema.required?.some((r) => /address/i.test(r))),
    async addresses(): Promise<Address[]> {
      return addressTool ? parseAddresses(await call(addressTool, buildArgs(addressTool, {}))) : [];
    },
    async search(query: string, addressId?: string): Promise<Product[]> {
      return parseProducts(await call(search, buildArgs(search, { query, addressId })));
    },
    async cart(addressId?: string): Promise<CartLine[]> {
      return parseCart(await call(getCart, buildArgs(getCart, { addressId })));
    },
    /** Replaces the cart with exactly these lines (merge first!). */
    async setCart(lines: CartLine[], addressId?: string): Promise<string> {
      return call(updateCart, buildArgs(updateCart, { addressId, items: lines }));
    },
    close: () => client.close(),
  };
}

/** Run async work with limited parallelism (to be gentle with Instamart). */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!);
      }
    }),
  );
  return out;
}

export const INSTAMART_APP_URL = "https://www.swiggy.com/instamart";
