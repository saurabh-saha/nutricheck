// Runs the chunks of one report: a few at a time, each retried once, cancellable, with a state per chunk for the progress panel.
// The network call is injected (`call`), so the tests use a fake. No React, no browser APIs except AbortSignal.
import { mergeMarkers, pickDate } from "./markers.js";

export const CONCURRENCY = 2;
export const RETRIES = 1;
export const isFatal = (err) => ["auth", "limit", "setup", "too_large", "bad_file"].includes(err?.code); // retrying cannot help

/**
 * chunks: [{ id, pages, ... }]. call(chunk, { signal }) -> { date, lab, markers } or throws an Error with a `code`.
 * states: Map-like object id -> { status: queued|running|retrying|done|failed|cancelled, attempts, error, result }.
 * Returns { states, cancelled, fatal }. Chunks already `done` in `states` are not run again (that is how "retry failed pages" works).
 */
export async function runChunks({ chunks, call, states = {}, concurrency = CONCURRENCY, retries = RETRIES, signal, onUpdate = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const state = { ...states };
  for (const c of chunks) if (!state[c.id] || state[c.id].status !== "done") state[c.id] = { status: "queued", attempts: 0, error: null, result: null };
  const set = (id, patch) => { state[id] = { ...state[id], ...patch }; onUpdate({ ...state }); };
  const todo = chunks.filter((c) => state[c.id].status === "queued");
  let next = 0, fatal = null;

  const runOne = async (chunk) => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (signal?.aborted) { set(chunk.id, { status: "cancelled" }); return; }
      set(chunk.id, { status: attempt ? "retrying" : "running", attempts: attempt + 1 });
      try {
        const result = await call(chunk, { signal });
        set(chunk.id, { status: "done", result, error: null });
        return;
      } catch (err) {
        if (signal?.aborted) { set(chunk.id, { status: "cancelled" }); return; }
        if (isFatal(err)) { fatal = err; set(chunk.id, { status: "failed", error: err }); return; }
        if (attempt === retries) { set(chunk.id, { status: "failed", error: err }); return; }
        await wait(600);
      }
    }
  };
  const worker = async () => {
    while (next < todo.length && !fatal && !signal?.aborted) await runOne(todo[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker));
  // Whatever never started is cancelled (user) or left queued-as-failed (fatal error).
  for (const c of todo) if (state[c.id].status === "queued") set(c.id, { status: signal?.aborted ? "cancelled" : "failed", error: signal?.aborted ? null : fatal });
  return { states: state, cancelled: Boolean(signal?.aborted), fatal };
}

/** Everything the done chunks found, in page order: { date, lab, markers, failedPages:[chunk…], complete }. */
export function collect(chunks, states) {
  const done = chunks.filter((c) => states[c.id]?.status === "done");
  const results = done.map((c) => states[c.id].result);
  const failed = chunks.filter((c) => states[c.id]?.status !== "done");
  return {
    date: pickDate(results.map((r) => r.date)),
    lab: results.map((r) => r.lab).find(Boolean) || null,
    markers: mergeMarkers(results.map((r) => r.markers)),
    failed,
    complete: failed.length === 0,
  };
}

/** A short summary for the panel: { done, total, running, label }. */
export function progress(chunks, states) {
  const total = chunks.length;
  const done = chunks.filter((c) => states[c.id]?.status === "done").length;
  const active = chunks.find((c) => ["running", "retrying"].includes(states[c.id]?.status));
  return { total, done, active, pct: total ? Math.round((done / total) * 100) : 0 };
}
