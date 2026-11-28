import { route } from "@/lib/api";
import { handleOAuthCallback } from "@/lib/delivery/callback";

/**
 * Swiggy's whitelisted local redirect URI is `http://localhost/callback`, so the Swiggy login
 * returns here (see DELIVERY_OAUTH_REDIRECT_URL / oauthRedirectUrl).
 */
export const GET = route(async (req: Request) => handleOAuthCallback(req, "swiggy"));
