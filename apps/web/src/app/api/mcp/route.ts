import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { bearer, verifyConnectorKey } from "@/lib/connector/keys";
import { buildFitEatMcpServer } from "@/lib/connector/server";
import { originOf } from "@/lib/oauth";

/**
 * FitEat's MCP server, for the user's own AI assistant (e.g. a Claude custom connector).
 * Auth: `Authorization: Bearer <connector key>` created on the Connect AI page.
 * Stateless Streamable HTTP: each request gets a fresh server bound to the key's user.
 */
async function handle(req: Request): Promise<Response> {
  const userId = await verifyConnectorKey(bearer(req));
  if (!userId) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Missing or invalid FitEat connector key" }, id: null },
      {
        status: 401,
        headers: {
          // Points assistants (Claude, ChatGPT) to "Sign in with FitEat".
          "WWW-Authenticate": `Bearer realm="fiteat", resource_metadata="${originOf(req)}/.well-known/oauth-protected-resource"`,
        },
      },
    );
  }
  const server = buildFitEatMcpServer(userId);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // Stateless: the response is fully built (JSON mode), so the server can be closed.
    void server.close();
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
export const maxDuration = 60;
