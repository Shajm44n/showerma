import { claudeProvider } from "./claude";
import { unavailableProvider } from "./unavailable";
import { mockProvider } from "./mock";
import { openRouterProvider } from "./openrouter";
import type { AIProvider } from "./types";

export * from "./types";

/**
 * Picks the AI provider: FITEAT_AI=openrouter|claude|mock if set, otherwise OpenRouter when
 * OPENROUTER_API_KEY is set, Claude when ANTHROPIC_API_KEY is set. Without a key, local
 * development uses sample answers; a production deployment never shows sample data to users
 * and says the AI is unavailable instead (set FITEAT_AI=mock to run a demo on purpose).
 */
export function getAI(): AIProvider {
  const choice =
    process.env.FITEAT_AI ??
    (process.env.OPENROUTER_API_KEY
      ? "openrouter"
      : process.env.ANTHROPIC_API_KEY
        ? "claude"
        : process.env.NODE_ENV === "production"
          ? "unavailable"
          : "mock");
  if (choice === "openrouter") return openRouterProvider;
  if (choice === "claude") return claudeProvider;
  if (choice === "unavailable") return unavailableProvider;
  return mockProvider;
}
