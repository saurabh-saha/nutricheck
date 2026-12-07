// The per-user daily AI budget: pure maths, shared by the server (which stores the spend) and the tests.
// Every number here is an ESTIMATE from the provider's reported token usage and the prices below; change them in one place.

/** USD per 1 million tokens, by model name as `generate()` reports it. `default` is used for any model not listed. */
export const PRICES = {
  "gemini-3.5-flash-lite": { input: 0.10, output: 0.40 },
  "gemini-flash-lite-latest": { input: 0.10, output: 0.40 },
  groq: { input: 0.15, output: 0.60 },
  default: { input: 0.30, output: 1.20 },
};

/** Photos: the tokens a provider reports for an image are billed at this multiple of the text input price, plus an assumed minimum size. */
export const IMAGE = { priceMultiplier: 2, minTokens: 800 };

export const DEFAULT_DAILY_BUDGET_USD = 0.10;

/** The daily budget in USD from `CHAT_DAILY_BUDGET_USD`, or the default when it is unset or not a positive number. */
export function dailyBudgetUsd(env = {}) {
  const n = Number(env.CHAT_DAILY_BUDGET_USD);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_DAILY_BUDGET_USD;
}

/** Estimated cost in USD of one model call. `images` is how many photos were sent. Text and image tokens both count; images cost more. */
export function estimateCost({ inputTokens = 0, outputTokens = 0, images = 0, model } = {}, prices = PRICES) {
  const p = prices[model] || (/groq|llama|gpt-oss/i.test(String(model)) ? prices.groq : null) || prices.default;
  const imageTokens = Math.min(inputTokens, Math.max(0, images) * IMAGE.minTokens); // the share of the input that is photos
  const textInput = inputTokens - imageTokens;
  const imageInput = imageTokens;
  const usd = (textInput * p.input + imageInput * p.input * IMAGE.priceMultiplier + outputTokens * p.output) / 1_000_000;
  return Math.round(usd * 1e8) / 1e8;
}

/** Where a user stands: { spentUsd, budgetUsd, remainingUsd, remainingPct (0 to 100), exhausted, resetsAt (next 00:00 UTC) }. */
export function budgetStatus(spentUsd, budgetUsd, now = new Date()) {
  const spent = Math.max(0, Number(spentUsd) || 0);
  const remaining = Math.max(0, budgetUsd - spent);
  const resetsAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
  return { spentUsd: spent, budgetUsd, remainingUsd: remaining, remainingPct: Math.round((remaining / budgetUsd) * 100), exhausted: spent >= budgetUsd, resetsAt };
}
