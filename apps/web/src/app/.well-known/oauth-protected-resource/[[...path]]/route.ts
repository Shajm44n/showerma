import { originOf, protectedResourceMetadata } from "@/lib/oauth";

/** RFC 9728: tells AI assistants where to sign in for FitEat's MCP server. */
export function GET(req: Request) {
  return Response.json(protectedResourceMetadata(originOf(req)), { headers: { "Access-Control-Allow-Origin": "*" } });
}
