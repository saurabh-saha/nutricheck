// Talks to the Netlify function that reads report pieces. The function stores nothing; nothing is kept until the person saves.
import { auth } from "../firebaseConfig";

const ENDPOINT = "/.netlify/functions/health-extract";
export const MAX_FILE_BYTES = 25_000_000; // the file stays on the device now, so this is only about the phone's memory
export const MAX_PAGES = 40;
export const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const CALL_TIMEOUT_MS = 30000;

/** A message when the file cannot be used, else null. */
export function checkUpload(file) {
  if (!file) return "Choose a file first.";
  if (!ACCEPT.split(",").includes(file.type)) return "Please choose a PDF or a JPEG, PNG or WebP photo.";
  if (file.size > MAX_FILE_BYTES) return "That file is over 25 MB. Try a photo of the key pages instead.";
  return null;
}

const fail = (message, code, extra = {}) => Object.assign(new Error(message), { code, ...extra });

async function post(body, { signal, fetchImpl = fetch } = {}) {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token) throw fail("Sign in to read a lab report.", "auth");
  // One controller for "the person cancelled" and "this call took too long" (AbortSignal.any is missing on older phones).
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, CALL_TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    if (signal?.aborted) throw fail("Cancelled.", "cancelled");
    throw timedOut ? fail("The AI took too long on this part.", "timeout") : fail("No connection. Check your internet and try again.", "network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw fail(data.error || "Couldn't read that part of the report.", data.code || (res.status >= 500 ? "unreadable" : "bad_request"), { status: res.status });
  return data;
}

/** Starts one report: counts it as one read for the day, however many pieces it has. Safe to call again for the same jobId. */
export const beginJob = (jobId, opts) => post({ action: "begin", jobId }, opts);

/** One piece: { kind: "text", text } or { kind: "image", image: { data, mimeType } } -> { date, lab, markers }. */
export async function readChunk(chunk, { jobId, signal, fetchImpl } = {}) {
  const body = { jobId, chunk: chunk.kind === "image" ? { image: chunk.image } : { text: chunk.text } };
  return (await post(body, { signal, fetchImpl })).result;
}

/** What to tell the person for each kind of failure. */
export function explain(err) {
  switch (err?.code) {
    case "timeout": return "The AI took too long. Try again, or add results by hand.";
    case "unreadable": return "The AI couldn't make sense of this part. Try again, or add results by hand.";
    case "empty": return "We opened the report but found no test results in it. Is it a lab report? You can add results by hand.";
    case "auth": return "Please sign in again to read a report.";
    case "limit": return err.message;
    case "network": return "No connection. Check your internet and try again.";
    case "setup": return "Reading reports isn't set up on this server yet.";
    case "pdf": return "We couldn't open that PDF. It may be damaged or password protected.";
    default: return err?.message || "Something went wrong reading the report.";
  }
}
