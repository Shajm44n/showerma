import { authServerMetadata, originOf } from "@/lib/oauth";

/** RFC 8414 authorization server metadata. */
export function GET(req: Request) {
  return Response.json(authServerMetadata(originOf(req)), { headers: { "Access-Control-Allow-Origin": "*" } });
}
