import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import { NextResponse } from "next/server";
import { jsonError, route } from "@/lib/api";
import { DELIVERY_PROVIDERS, deliveryAuthDisabled, isDeliveryProvider, oauthRedirectUrl } from "@/lib/delivery/config";
import { DbOAuthProvider } from "@/lib/delivery/oauth";
import { getUserId } from "@/lib/user";

/** Starts the OAuth login with the delivery app (e.g. Swiggy phone + OTP). */
export const GET = route(async (req: Request, { params }: { params: Promise<{ provider: string }> }) => {
  const { provider } = await params;
  if (!isDeliveryProvider(provider)) return jsonError(404, "Unknown delivery app");
  const origin = new URL(req.url).origin;
  if (deliveryAuthDisabled()) return NextResponse.redirect(new URL("/delivery", origin));

  const userId = await getUserId();
  const oauth = new DbOAuthProvider(userId, provider, oauthRedirectUrl(provider, origin));
  try {
    const result = await auth(oauth, { serverUrl: DELIVERY_PROVIDERS[provider].url() });
    if (result === "REDIRECT" && oauth.authorizationUrl) return NextResponse.redirect(oauth.authorizationUrl);
    return NextResponse.redirect(new URL("/delivery?connected=1", origin));
  } catch (err) {
    console.error(err);
    const msg = `Could not start the ${DELIVERY_PROVIDERS[provider].name} login. It may not allow this app's address yet.`;
    return NextResponse.redirect(new URL(`/delivery?error=${encodeURIComponent(msg)}`, origin));
  }
});
