/** Swiggy MCP servers FitEat connects to. Only Swiggy allows third-party builders today. */
export const DELIVERY_PROVIDERS = {
  swiggy: {
    name: "Swiggy Food",
    // Official endpoint: https://github.com/Swiggy/swiggy-mcp-server-manifest
    url: () => process.env.SWIGGY_FOOD_MCP_URL ?? "https://mcp.swiggy.com/food",
    returnTo: "/delivery",
  },
  instamart: {
    name: "Swiggy Instamart",
    // Official endpoint (same manifest): https://mcp.swiggy.com/im
    url: () => process.env.SWIGGY_INSTAMART_MCP_URL ?? "https://mcp.swiggy.com/im",
    returnTo: "/plan/grocery",
  },
} as const;

export type DeliveryProviderId = keyof typeof DELIVERY_PROVIDERS;

export function isDeliveryProvider(id: string): id is DeliveryProviderId {
  return id in DELIVERY_PROVIDERS;
}

/**
 * Swiggy connections in the app are shown only once Swiggy has approved this deployment's
 * login address (set SWIGGY_ENABLED=true then). Until then users order through Claude.
 */
export const swiggyEnabled = () => process.env.SWIGGY_ENABLED === "true" || deliveryAuthDisabled();

/** Test-only: connect without OAuth (for a local fake MCP server). */
export const deliveryAuthDisabled = () => process.env.DELIVERY_MCP_AUTH === "none";

/**
 * OAuth redirect URL. Swiggy only accepts whitelisted redirect URIs (localhost works for local
 * development); a deployed FitEat URL must be approved through Swiggy's builder access form.
 */
export function oauthRedirectUrl(provider: DeliveryProviderId, origin: string): string {
  if (process.env.DELIVERY_OAUTH_REDIRECT_URL) return process.env.DELIVERY_OAUTH_REDIRECT_URL;
  // Swiggy's whitelist includes http://localhost/callback, so every Swiggy server uses /callback
  // (the OAuth state tells the callback which one).
  return provider === "swiggy" || provider === "instamart" ? `${origin}/callback` : `${origin}/api/delivery/${provider}/callback`;
}
