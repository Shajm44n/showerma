import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const clients = new Map<string, { id: string; name: string; redirectUris: string[] }>();
vi.mock("./db", () => ({
  db: {
    oAuthClient: {
      findUnique: async ({ where }: { where: { id: string } }) => clients.get(where.id) ?? null,
      upsert: async ({ create }: { create: { id: string; name: string; redirectUris: string[] } }) => {
        clients.set(create.id, create);
        return create;
      },
      create: async ({ data }: { data: { id: string; name: string; redirectUris: string[] } }) => {
        clients.set(data.id, data);
        return data;
      },
    },
  },
}));

const { registerClient, resolveClient, validateAuthorize, authServerMetadata } = await import("./oauth");

const CIMD = "https://claude.ai/oauth/mcp-oauth-client-metadata";
const CALLBACK = "https://claude.ai/api/mcp/auth_callback";
const challenge = "a".repeat(43);

beforeEach(() => clients.clear());
afterEach(() => vi.unstubAllGlobals());

describe("client registration", () => {
  it("registers clients dynamically and rejects non-https redirect URIs", async () => {
    const c = await registerClient({ client_name: "Claude", redirect_uris: [CALLBACK] });
    expect(c.client_id).toMatch(/^fe_/);
    await expect(registerClient({ redirect_uris: ["http://evil.example/cb"] })).rejects.toThrow(/https/);
    await expect(registerClient({})).rejects.toThrow();
  });

  it("accepts a Client ID Metadata Document (Claude's published identity)", async () => {
    const fetchMock = vi.fn(async () => Response.json({ client_id: CIMD, client_name: "Claude", redirect_uris: [CALLBACK] }));
    vi.stubGlobal("fetch", fetchMock);
    const client = await resolveClient(CIMD);
    expect(client).toMatchObject({ id: CIMD, name: "Claude", redirectUris: [CALLBACK] });
    await resolveClient(CIMD); // cached
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects metadata documents that don't match their URL, and unknown ids", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ client_id: "https://other.example/x", redirect_uris: [CALLBACK] })));
    await expect(resolveClient(CIMD)).rejects.toThrow(/Invalid client metadata/);
    await expect(resolveClient("not-a-client")).rejects.toThrow(/Unknown client/);
    await expect(resolveClient("http://insecure.example/meta")).rejects.toThrow(/Unknown client/);
  });
});

describe("authorize validation", () => {
  it("requires PKCE S256 and a registered redirect URI", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ client_id: CIMD, client_name: "Claude", redirect_uris: [CALLBACK] })));
    const base = { response_type: "code", client_id: CIMD, redirect_uri: CALLBACK, code_challenge: challenge, code_challenge_method: "S256", state: "s" };
    await expect(validateAuthorize(base)).resolves.toMatchObject({ client: { name: "Claude" } });
    await expect(validateAuthorize({ ...base, redirect_uri: "https://evil.example/cb" })).rejects.toThrow(/return address/);
    await expect(validateAuthorize({ ...base, code_challenge_method: "plain" })).rejects.toThrow(/incomplete/);
    await expect(validateAuthorize({ ...base, code_challenge: undefined })).rejects.toThrow(/incomplete/);
  });

  it("advertises what Claude needs", () => {
    const m = authServerMetadata("https://fiteat.example");
    expect(m).toMatchObject({
      authorization_endpoint: "https://fiteat.example/oauth/authorize",
      token_endpoint: "https://fiteat.example/api/oauth/token",
      registration_endpoint: "https://fiteat.example/api/oauth/register",
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      client_id_metadata_document_supported: true,
    });
  });
});
