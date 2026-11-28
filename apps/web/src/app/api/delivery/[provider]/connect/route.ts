import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import { NextResponse } from "next/server";
import { jsonError, route } from "@/lib/api";
import { DELIVERY_PROVIDERS, deliveryAuthDisabled, isDeliveryProvider, oauthRedirectUrl, swiggyEnabled } from "@/lib/delivery/config";
import { DbOAuthProvider } from "@/lib/delivery/oauth";
import { getUserId } from "@/lib/user";

/** Starts the OAuth login with the delivery app (e.g. Swiggy phone + OTP). */
export const GET = route(async (req: Request, { params }: { params: Promise<{ provider: string }> }) => {
  const { provider } = await params;
  if (!isDeliveryProvider(provider) || !swiggyEnabled()) return jsonError(404, "Not available");
  const origin = new URL(req.url).origin;
  const back = DELIVERY_PROVIDERS[provider].returnTo;
  if (deliveryAuthDisabled()) return NextResponse.redirect(new URL(back, origin));

  const userId = await getUserId();
  const oauth = new DbOAuthProvider(userId, provider, oauthRedirectUrl(provider, origin));
  try {
    const result = await auth(oauth, { serverUrl: DELIVERY_PROVIDERS[provider].url() });
    if (result === "REDIRECT" && oauth.authorizationUrl) return NextResponse.redirect(oauth.authorizationUrl);
    return NextResponse.redirect(new URL(`${back}?connected=${provider}`, origin));
  } catch (err) {
    console.error(err);
    const msg = `Could not start the ${DELIVERY_PROVIDERS[provider].name} login. It may not allow this app's address yet.`;
    return NextResponse.redirect(new URL(`${back}?error=${encodeURIComponent(msg)}`, origin));
  }
});
