// Sends pasted text to our function to be read by the AI (only after the person chose to). The function stores nothing.
import { auth } from "../firebaseConfig";
import { capStatus, overCapMessage } from "./limits";

const ENDPOINT = "/.netlify/functions/health-parse";
const CALL_TIMEOUT_MS = 30000;
const fail = (message, code) => Object.assign(new Error(message), { code });

/** text -> { date, lab, markers, dropped }. Throws an Error with a `code`. The cap is checked here first, and again on the server. */
export async function parseWithAi(text, { pasteId, signal, fetchImpl = fetch } = {}) {
  if (capStatus(text).over) throw fail(overCapMessage(text), "too_long");
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) throw fail("Sign in to read your results.", "auth");
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, CALL_TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ pasteId, text }), signal: controller.signal });
  } catch {
    if (signal?.aborted) throw fail("Cancelled.", "cancelled");
    throw timedOut ? fail("The AI took too long.", "timeout") : fail("No connection.", "network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw fail(data.error || "Couldn't read that.", data.code || (res.status >= 500 ? "unreadable" : "bad_request"));
  return data.result;
}

/** Retry once on a timeout, a dropped connection or an unusable answer (never on sign-in, limit or too-long). onStatus("reading" | "retrying"). */
export async function parseWithRetry(call, { onStatus = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  onStatus("reading");
  try { return await call(); }
  catch (err) {
    if (!["timeout", "network", "unreadable"].includes(err.code)) throw err;
    onStatus("retrying");
    await wait(800);
    return call();
  }
}

/** What to tell the person for each kind of failure. */
export function explain(err) {
  switch (err?.code) {
    case "too_long": return err.message;
    case "timeout": return "The AI took too long. Try again, paste fewer pages, or add results by hand.";
    case "unreadable": return "The AI couldn't make sense of that text. Try again, or add results by hand.";
    case "empty": return "We found no test results in that text. Is it from a lab report? You can add results by hand.";
    case "auth": return "Please sign in again to use this.";
    case "limit": return err.message;
    case "network": return "No connection. Check your internet and try again.";
    case "setup": return "Reading pasted text isn't set up on this server yet.";
    case "cancelled": return "Cancelled.";
    default: return err?.message || "Something went wrong.";
  }
}
