import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";

/**
 * Minimal OAuth 2.1 authorization server so AI assistants (Claude, ChatGPT) can connect to
 * FitEat's MCP server with "Sign in": the user logs in to FitEat and taps Allow.
 * Supports PKCE (S256), dynamic client registration and Client ID Metadata Documents.
 */

export const ACCESS_TOKEN_DAYS = 30;
const CODE_MINUTES = 10;

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const b64url = (buf: Buffer) => buf.toString("base64url");

export class OAuthError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Public origin of this deployment, as seen by the client (works behind Vercel's proxy). */
export function originOf(req: Request): string {
  const url = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? url.host;
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export function authServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["fiteat"],
    client_id_metadata_document_supported: true,
  };
}

export function protectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    scopes_supported: ["fiteat"],
    bearer_methods_supported: ["header"],
    resource_name: "FitEat",
  };
}

const RedirectUri = z.url().refine((u) => {
  const url = new URL(u);
  return url.protocol === "https:" || url.hostname === "localhost" || url.hostname === "127.0.0.1";
}, "redirect_uri must be https (or localhost)");

const RegistrationSchema = z.object({
  client_name: z.string().max(100).optional(),
  redirect_uris: z.array(RedirectUri).min(1).max(10),
});

/** Dynamic client registration (RFC 7591). */
export async function registerClient(body: unknown) {
  const parsed = RegistrationSchema.safeParse(body);
  if (!parsed.success) throw new OAuthError("invalid_client_metadata", parsed.error.issues[0]?.message ?? "Invalid client metadata");
  const id = `fe_${b64url(randomBytes(16))}`;
  const client = await db.oAuthClient.create({
    data: { id, name: parsed.data.client_name ?? "AI assistant", redirectUris: parsed.data.redirect_uris },
  });
  return {
    client_id: client.id,
    client_name: client.name,
    redirect_uris: parsed.data.redirect_uris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
  };
}

const CimdSchema = z.object({
  client_id: z.string(),
  client_name: z.string().max(100).optional(),
  redirect_uris: z.array(RedirectUri).min(1),
});

/**
 * Finds a client by id. An https client_id is a Client ID Metadata Document URL: it is fetched
 * (and cached) and must list its own URL as client_id.
 */
export async function resolveClient(clientId: string): Promise<{ id: string; name: string; redirectUris: string[] }> {
  const existing = await db.oAuthClient.findUnique({ where: { id: clientId } });
  if (existing) return { id: existing.id, name: existing.name, redirectUris: existing.redirectUris as string[] };

  let url: URL;
  try {
    url = new URL(clientId);
  } catch {
    throw new OAuthError("invalid_client", "Unknown client");
  }
  if (url.protocol !== "https:") throw new OAuthError("invalid_client", "Unknown client");
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new OAuthError("invalid_client", "Could not load the client's metadata");
  const doc = CimdSchema.safeParse(await res.json().catch(() => null));
  if (!doc.success || doc.data.client_id !== clientId) throw new OAuthError("invalid_client", "Invalid client metadata document");
  const name = doc.data.client_name ?? url.hostname;
  await db.oAuthClient.upsert({
    where: { id: clientId },
    update: { name, redirectUris: doc.data.redirect_uris },
    create: { id: clientId, name, redirectUris: doc.data.redirect_uris },
  });
  return { id: clientId, name, redirectUris: doc.data.redirect_uris };
}

export const AuthorizeParams = z.object({
  response_type: z.literal("code"),
  client_id: z.string().min(1).max(500),
  redirect_uri: z.string().min(1).max(1000),
  code_challenge: z.string().min(43).max(128),
  code_challenge_method: z.literal("S256"),
  state: z.string().max(1000).optional(),
  scope: z.string().max(200).optional(),
  resource: z.string().max(500).optional(),
});
export type AuthorizeParams = z.infer<typeof AuthorizeParams>;

/** Validates an authorization request; the redirect_uri must be one the client registered. */
export async function validateAuthorize(params: Record<string, string | undefined>) {
  const p = AuthorizeParams.safeParse(params);
  if (!p.success) throw new OAuthError("invalid_request", "This connection link is incomplete. Please start again from your AI assistant.");
  const client = await resolveClient(p.data.client_id);
  if (!client.redirectUris.includes(p.data.redirect_uri)) {
    throw new OAuthError("invalid_request", "This assistant's return address isn't registered.");
  }
  return { params: p.data, client };
}

export async function createCode(userId: string, p: AuthorizeParams): Promise<string> {
  const code = b64url(randomBytes(32));
  await db.oAuthCode.create({
    data: {
      codeHash: sha256(code),
      clientId: p.client_id,
      userId,
      redirectUri: p.redirect_uri,
      codeChallenge: p.code_challenge,
      expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
    },
  });
  return code;
}

async function issueTokens(userId: string, clientId: string, label: string) {
  const access = `fiteat_${b64url(randomBytes(32))}`;
  const refresh = `fiteatr_${b64url(randomBytes(32))}`;
  await db.connectorKey.create({
    data: {
      userId,
      keyHash: sha256(access),
      hint: access.slice(-4),
      label,
      clientId,
      refreshHash: sha256(refresh),
      expiresAt: new Date(Date.now() + ACCESS_TOKEN_DAYS * 24 * 3600 * 1000),
    },
  });
  return {
    access_token: access,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_DAYS * 24 * 3600,
    refresh_token: refresh,
    scope: "fiteat",
  };
}

/** Token endpoint: authorization_code (with PKCE) and refresh_token grants. */
export async function exchangeToken(form: URLSearchParams) {
  const grant = form.get("grant_type");
  const clientId = form.get("client_id") ?? "";
  if (grant === "authorization_code") {
    const code = form.get("code") ?? "";
    const verifier = form.get("code_verifier") ?? "";
    const row = await db.oAuthCode.findUnique({ where: { codeHash: sha256(code) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) throw new OAuthError("invalid_grant", "Code is invalid or expired");
    // Single use, even if the rest of the checks fail.
    await db.oAuthCode.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    if (row.clientId !== clientId) throw new OAuthError("invalid_grant", "Code was issued to another client");
    if (row.redirectUri !== form.get("redirect_uri")) throw new OAuthError("invalid_grant", "redirect_uri mismatch");
    if (b64url(createHash("sha256").update(verifier).digest()) !== row.codeChallenge) {
      throw new OAuthError("invalid_grant", "PKCE verification failed");
    }
    const client = await db.oAuthClient.findUnique({ where: { id: clientId } });
    return issueTokens(row.userId, clientId, client?.name ?? "AI assistant");
  }
  if (grant === "refresh_token") {
    const refresh = form.get("refresh_token") ?? "";
    const row = await db.connectorKey.findUnique({ where: { refreshHash: sha256(refresh) } });
    if (!row || (clientId && row.clientId !== clientId)) throw new OAuthError("invalid_grant", "Refresh token is invalid");
    // Rotate: the old access/refresh pair stops working.
    await db.connectorKey.delete({ where: { id: row.id } });
    return issueTokens(row.userId, row.clientId ?? clientId, row.label);
  }
  throw new OAuthError("unsupported_grant_type", "Unsupported grant_type");
}
