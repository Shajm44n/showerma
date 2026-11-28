import { claudeProvider } from "./claude";
import { mockProvider } from "./mock";
import { openRouterProvider } from "./openrouter";
import type { AIProvider } from "./types";

export * from "./types";

/**
 * Picks the AI provider: FITEAT_AI=openrouter|claude|mock if set, otherwise OpenRouter when
 * OPENROUTER_API_KEY is set, Claude when ANTHROPIC_API_KEY is set, else the offline mock.
 */
export function getAI(): AIProvider {
  const choice =
    process.env.FITEAT_AI ??
    (process.env.OPENROUTER_API_KEY ? "openrouter" : process.env.ANTHROPIC_API_KEY ? "claude" : "mock");
  if (choice === "openrouter") return openRouterProvider;
  if (choice === "claude") return claudeProvider;
  return mockProvider;
}
