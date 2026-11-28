import { exchangeToken, OAuthError } from "@/lib/oauth";

const noStore = { "Cache-Control": "no-store", Pragma: "no-cache" };

/** OAuth token endpoint (authorization_code + PKCE, refresh_token). */
export async function POST(req: Request) {
  try {
    const type = req.headers.get("content-type") ?? "";
    const form = type.includes("application/json")
      ? new URLSearchParams(Object.entries((await req.json()) as Record<string, string>))
      : new URLSearchParams(await req.text());
    return Response.json(await exchangeToken(form), { headers: noStore });
  } catch (err) {
    if (err instanceof OAuthError) return Response.json({ error: err.code, error_description: err.message }, { status: err.status, headers: noStore });
    console.error(err);
    return Response.json({ error: "server_error" }, { status: 500, headers: noStore });
  }
}
