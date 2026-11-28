import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import { randomBytes } from "node:crypto";
import { Prisma } from "../../generated/prisma/client";
import { db } from "../db";
import type { DeliveryProviderId } from "./config";

/**
 * OAuth client state for one user + delivery provider, persisted in the database so the
 * flow survives across serverless requests (connect → provider login → callback).
 */
export class DbOAuthProvider implements OAuthClientProvider {
  /** Set when the SDK asks us to send the user to the provider's login page. */
  authorizationUrl: URL | null = null;

  constructor(
    private readonly userId: string,
    private readonly provider: DeliveryProviderId,
    private readonly redirect: string,
  ) {}

  private where() {
    return { userId_provider: { userId: this.userId, provider: this.provider } };
  }

  private async row() {
    return db.deliveryConnection.findUnique({ where: this.where() });
  }

  private async save(input: { clientInfo?: object | null; tokens?: object | null; codeVerifier?: string; state?: string }) {
    const json = (v: object | null | undefined) => (v === null ? Prisma.DbNull : (v as Prisma.InputJsonValue | undefined));
    const data = { ...input, clientInfo: json(input.clientInfo), tokens: json(input.tokens) };
    await db.deliveryConnection.upsert({
      where: this.where(),
      update: data,
      create: { userId: this.userId, provider: this.provider, ...data },
    });
  }

  get redirectUrl() {
    return this.redirect;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "FitEat",
      redirect_uris: [this.redirect],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  async state() {
    const state = randomBytes(16).toString("hex");
    await this.save({ state });
    return state;
  }

  async expectedState() {
    return (await this.row())?.state ?? null;
  }

  async clientInformation() {
    return ((await this.row())?.clientInfo ?? undefined) as OAuthClientInformationMixed | undefined;
  }

  async saveClientInformation(info: OAuthClientInformationMixed) {
    await this.save({ clientInfo: info as object });
  }

  async tokens() {
    return ((await this.row())?.tokens ?? undefined) as OAuthTokens | undefined;
  }

  async saveTokens(tokens: OAuthTokens) {
    await this.save({ tokens: tokens as object });
  }

  redirectToAuthorization(url: URL) {
    this.authorizationUrl = url;
  }

  async saveCodeVerifier(codeVerifier: string) {
    await this.save({ codeVerifier });
  }

  async codeVerifier() {
    const v = (await this.row())?.codeVerifier;
    if (!v) throw new Error("No PKCE code verifier saved");
    return v;
  }

  async invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier") {
    if (scope === "all" || scope === "client") await this.save({ clientInfo: null, tokens: null });
    else if (scope === "tokens") await this.save({ tokens: null });
  }
}
