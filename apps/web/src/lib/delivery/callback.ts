import { auth } from "@modelcontextprotocol/sdk/client/auth.js";
import { NextResponse } from "next/server";
import { getUserId } from "../user";
import { DELIVERY_PROVIDERS, oauthRedirectUrl, type DeliveryProviderId } from "./config";
import { DbOAuthProvider } from "./oauth";

/** OAuth redirect target: exchanges the code for tokens and returns to the Delivery page. */
export async function handleOAuthCallback(req: Request, provider: DeliveryProviderId): Promise<Response> {
  const url = new URL(req.url);
  const back = DELIVERY_PROVIDERS[provider].returnTo;
  const fail = (msg: string) => NextResponse.redirect(new URL(`${back}?error=${encodeURIComponent(msg)}`, url.origin));

  const code = url.searchParams.get("code");
  if (!code) return fail(url.searchParams.get("error_description") ?? "Login was cancelled.");

  const userId = await getUserId();
  const oauth = new DbOAuthProvider(userId, provider, oauthRedirectUrl(provider, url.origin));
  const expected = await oauth.expectedState();
  if (!expected || url.searchParams.get("state") !== expected) return fail("Login check failed. Please try again.");

  try {
    await auth(oauth, { serverUrl: DELIVERY_PROVIDERS[provider].url(), authorizationCode: code });
  } catch (err) {
    console.error(err);
    return fail(`Could not finish the ${DELIVERY_PROVIDERS[provider].name} login. Please try again.`);
  }
  return NextResponse.redirect(new URL(`${back}?connected=${provider}`, url.origin));
}
