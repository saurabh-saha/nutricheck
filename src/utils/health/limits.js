// How much pasted text we accept. Shared by the browser (before sending) and the server (checked again).
export const MAX_INPUT_TOKENS = 6000;
export const CHARS_PER_TOKEN = 3.5;
export const MAX_INPUT_CHARS = Math.floor(MAX_INPUT_TOKENS * CHARS_PER_TOKEN); // 21,000

/** A rough token count: characters / 3.5, rounded up. */
export const estimateTokens = (text) => Math.ceil(String(text ?? "").length / CHARS_PER_TOKEN);

/** { tokens, max, pct, over, overChars }: for the counter under the box and the checks on both sides. */
export function capStatus(text) {
  const tokens = estimateTokens(text);
  const len = String(text ?? "").length;
  return { tokens, max: MAX_INPUT_TOKENS, pct: Math.min(100, Math.round((tokens / MAX_INPUT_TOKENS) * 100)), over: len > MAX_INPUT_CHARS, overChars: Math.max(0, len - MAX_INPUT_CHARS) };
}

/** What to tell the person when the paste is over the cap. */
export const overCapMessage = (text) => {
  const { overChars, tokens } = capStatus(text);
  const pages = Math.max(2, Math.ceil(tokens / MAX_INPUT_TOKENS));
  return `That is about ${tokens.toLocaleString()} tokens and the limit is ${MAX_INPUT_TOKENS.toLocaleString()}. Remove about ${overChars.toLocaleString()} characters (notes and interpretation text are the safest to cut), or paste it in ${pages} parts and read each one.`;
};
