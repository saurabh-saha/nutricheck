// Opening an assistant with the prompt, and copying / reading the clipboard. Pure: the browser pieces are passed in so they can be tested.
// The prompt is a fixed text. It never contains anything about the person, so nothing personal is ever in a URL.
import { SCHEMA, buildPrompt } from "./paste.js";

export const MAX_URL_CHARS = 1800;

/** Short enough for a link. The full prompt (with our marker names) goes to the clipboard instead. */
export const compactPrompt = () => `Turn my attached lab report into JSON. Reply with ONLY one JSON block, no other words, in this shape: ${SCHEMA} One entry per test with a numeric result ("value" is a number). refLow and refHigh are the printed reference limits as numbers, null if none. Keep units as printed. Skip text-only results, interpretation and notes. Do not include my name, phone, address or any ID in the answer.`;

export const ASSISTANTS = {
  chatgpt: { label: "ChatGPT", base: "https://chatgpt.com/", param: "q" },
  claude: { label: "Claude", base: "https://claude.ai/new", param: "q" },
  gemini: { label: "Gemini", base: "https://gemini.google.com/app", param: null }, // no prefill: the clipboard carries the prompt
};

/**
 * -> { url, label, prefilled, clipboardText }.
 * `prefilled` is false when the link could not carry the prompt (Gemini, or a link that came out too long): the person pastes it from the clipboard.
 * The clipboard always gets the full prompt, with the canonical marker names.
 */
export function launchFor(kind = "chatgpt", { full = buildPrompt(), compact = compactPrompt() } = {}) {
  const a = ASSISTANTS[kind] || ASSISTANTS.chatgpt;
  const clipboardText = full;
  if (a.param) {
    const url = `${a.base}${a.base.includes("?") ? "&" : "?"}${a.param}=${encodeURIComponent(compact)}`;
    if (url.length <= MAX_URL_CHARS) return { url, label: a.label, prefilled: true, clipboardText };
  }
  return { url: a.base, label: a.label, prefilled: false, clipboardText };
}

/** Copy text. Uses the async clipboard, then the old textarea trick. -> { ok, method: "clipboard" | "fallback" | null }. */
export async function copyText(text, { clipboard = globalThis.navigator?.clipboard, doc = globalThis.document } = {}) {
  try {
    if (clipboard?.writeText) { await clipboard.writeText(text); return { ok: true, method: "clipboard" }; }
  } catch { /* blocked: try the fallback */ }
  try {
    if (doc?.body && doc.execCommand) {
      const ta = doc.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      doc.body.appendChild(ta);
      ta.select();
      const ok = doc.execCommand("copy");
      ta.remove();
      if (ok) return { ok: true, method: "fallback" };
    }
  } catch { /* nothing more to try */ }
  return { ok: false, method: null };
}

/** Read the clipboard. Only call from a button press. -> { ok, text } or { ok: false, reason }. */
export async function readClipboardText({ clipboard = globalThis.navigator?.clipboard } = {}) {
  if (!clipboard?.readText) return { ok: false, reason: "Your browser doesn't allow reading the clipboard. Press and hold in the box and choose Paste." };
  try {
    const text = await clipboard.readText();
    return text?.trim() ? { ok: true, text } : { ok: false, reason: "The clipboard is empty. Copy the answer in ChatGPT first." };
  } catch {
    return { ok: false, reason: "Paste was blocked. Press and hold in the box and choose Paste." };
  }
}
