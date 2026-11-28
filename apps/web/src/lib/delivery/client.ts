import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { db } from "../db";
import { DELIVERY_PROVIDERS, deliveryAuthDisabled, oauthRedirectUrl, type DeliveryProviderId } from "./config";
import { DbOAuthProvider } from "./oauth";

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface DeliveryTools {
  provider: DeliveryProviderId;
  list: ToolDef[];
  call(name: string, args: Record<string, unknown>): Promise<string>;
  close(): Promise<void>;
}

export class DeliveryNotConnectedError extends Error {}

/**
 * FitEat only ever reads from delivery apps. Tools that change state (cart, orders, bookings,
 * payments, addresses) are never exposed to the AI. Swiggy orders are cash-on-delivery and
 * cannot be cancelled, so ordering stays in the Swiggy app with the user.
 */
const WRITE_TOOL = /(place|create|add|update|edit|remove|delete|clear|checkout|order|book|reserve|cancel|pay|apply|coupon|cart|address|track)/i;

export function isReadOnlyTool(t: { name: string; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } }) {
  if (t.annotations?.destructiveHint) return false;
  // Name check applies even to tools annotated read-only: we prefer missing a tool to
  // exposing one that changes the user's cart or orders.
  return !WRITE_TOOL.test(t.name);
}

const MAX_TOOL_OUTPUT = 8000;

export async function isConnected(userId: string, provider: DeliveryProviderId) {
  if (deliveryAuthDisabled()) return true;
  const row = await db.deliveryConnection.findUnique({ where: { userId_provider: { userId, provider } } });
  return Boolean(row?.tokens);
}

/** Opens an authenticated MCP connection to one of the user's Swiggy servers (all tools). */
export async function openMcp(userId: string, provider: DeliveryProviderId, origin: string) {
  const cfg = DELIVERY_PROVIDERS[provider];
  if (!(await isConnected(userId, provider))) throw new DeliveryNotConnectedError(`Connect ${cfg.name} first.`);

  const authProvider = deliveryAuthDisabled()
    ? undefined
    : new DbOAuthProvider(userId, provider, oauthRedirectUrl(provider, origin));
  const transport = new StreamableHTTPClientTransport(new URL(cfg.url()), { authProvider });
  const client = new Client({ name: "fiteat", version: "0.1.0" });
  try {
    await client.connect(transport);
  } catch (err) {
    if (authProvider?.authorizationUrl) throw new DeliveryNotConnectedError(`Your ${cfg.name} login expired. Connect again.`);
    throw err;
  }
  const { tools } = await client.listTools();
  return { client, tools };
}

/** Plain text of an MCP tool result (structured content as JSON if there is no text). */
export function resultText(raw: unknown): string {
  const res = raw as { content?: unknown; structuredContent?: unknown; isError?: boolean };
  const content = (res.content ?? []) as { type: string; text?: string }[];
  const text = content
    .map((c) => (c.type === "text" ? c.text : `[${c.type}]`))
    .join("\n")
    .trim();
  return (res.isError ? `Error: ${text}` : text) || JSON.stringify(res.structuredContent ?? {});
}

export async function connectDelivery(userId: string, provider: DeliveryProviderId, origin: string): Promise<DeliveryTools> {
  const { client, tools } = await openMcp(userId, provider, origin);

  const list: ToolDef[] = tools.filter(isReadOnlyTool).map((t) => ({
    name: t.name,
    description: (t.description ?? "").slice(0, 1000),
    parameters: t.inputSchema as Record<string, unknown>,
  }));
  const allowed = new Set(list.map((t) => t.name));

  return {
    provider,
    list,
    async call(name, args) {
      if (!allowed.has(name)) return `Tool "${name}" is not available. FitEat can only search and read menus.`;
      const out = resultText(await client.callTool({ name, arguments: args }));
      return out.length > MAX_TOOL_OUTPUT ? `${out.slice(0, MAX_TOOL_OUTPUT)}\n…(truncated)` : out;
    },
    close: () => client.close(),
  };
}
