import { AIError, type AIProvider } from "./types";

const MESSAGE = "Our AI helper is taking a short break. Please try again in a little while.";
const fail = async (): Promise<never> => {
  throw new AIError(MESSAGE);
};

/** Used in production when no AI service is configured: clear message, never sample data. */
export const unavailableProvider: AIProvider = {
  name: "unavailable",
  extractLabReport: fail,
  estimateMeal: fail,
  generatePlan: fail,
  groceryList: fail,
  chooseGroceryProducts: fail,
  adviseFromImages: fail,
  recipe: fail,
  suggestDelivery: fail,
  async *companionReply() {
    yield* [];
    throw new AIError(MESSAGE);
  },
};
