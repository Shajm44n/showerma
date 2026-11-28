/** Food delivery MCP servers FitEat can read from. Only Swiggy allows third-party builders today. */
export const DELIVERY_PROVIDERS = {
  swiggy: {
    name: "Swiggy Food",
    // Official endpoint: https://github.com/Swiggy/swiggy-mcp-server-manifest
    url: () => process.env.SWIGGY_FOOD_MCP_URL ?? "https://mcp.swiggy.com/food",
  },
} as const;

export type DeliveryProviderId = keyof typeof DELIVERY_PROVIDERS;

export function isDeliveryProvider(id: string): id is DeliveryProviderId {
  return id in DELIVERY_PROVIDERS;
}

/** Test-only: connect without OAuth (for a local fake MCP server). */
export const deliveryAuthDisabled = () => process.env.DELIVERY_MCP_AUTH === "none";

/**
 * OAuth redirect URL. Swiggy only accepts whitelisted redirect URIs (localhost works for local
 * development); a deployed FitEat URL must be approved through Swiggy's builder access form.
 */
export function oauthRedirectUrl(provider: DeliveryProviderId, origin: string): string {
  if (process.env.DELIVERY_OAUTH_REDIRECT_URL) return process.env.DELIVERY_OAUTH_REDIRECT_URL;
  // Swiggy's whitelist includes http://localhost/callback, so it uses the /callback path.
  return provider === "swiggy" ? `${origin}/callback` : `${origin}/api/delivery/${provider}/callback`;
}
