import { OAuthError, registerClient } from "@/lib/oauth";

/** Dynamic client registration (RFC 7591), used by assistants that "register automatically". */
export async function POST(req: Request) {
  try {
    return Response.json(await registerClient(await req.json().catch(() => null)), { status: 201 });
  } catch (err) {
    if (err instanceof OAuthError) return Response.json({ error: err.code, error_description: err.message }, { status: err.status });
    console.error(err);
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}
