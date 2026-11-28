import { claudeProvider } from "./claude";
import { mockProvider } from "./mock";
import type { AIProvider } from "./types";

export * from "./types";

/** Claude when ANTHROPIC_API_KEY is set (or FITEAT_AI=claude), otherwise the offline mock. */
export function getAI(): AIProvider {
  const choice = process.env.FITEAT_AI ?? (process.env.ANTHROPIC_API_KEY ? "claude" : "mock");
  return choice === "claude" ? claudeProvider : mockProvider;
}
