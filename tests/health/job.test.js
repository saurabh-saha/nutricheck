import { describe, it, expect, vi } from "vitest";
import { runChunks, collect, progress, isFatal, CONCURRENCY } from "../../src/utils/health/job.js";
import { mergeMarkers, pickDate, cleanMarker } from "../../src/utils/health/markers.js";

const chunks = (n) => Array.from({ length: n }, (_, i) => ({ id: `c${i + 1}`, kind: "text", pages: [i + 1, i + 1] }));
const mk = (name, value, page) => cleanMarker({ name, value, unit: "u", low: 1, high: 9, page });
const ok = (c) => ({ date: "2026-01-05", lab: null, markers: [mk(`Fake ${c.id}`, 5, c.pages[0])] });
const err = (code, message = code) => Object.assign(new Error(message), { code });
const noWait = () => Promise.resolve();

describe("runChunks", () => {
  it("reads every chunk and ends with all done", async () => {
    const { states } = await runChunks({ chunks: chunks(5), call: async (c) => ok(c), wait: noWait });
    expect(Object.values(states).every((s) => s.status === "done")).toBe(true);
  });

  it("never runs more than the concurrency limit at once", async () => {
    let running = 0, peak = 0;
    const call = async (c) => { running++; peak = Math.max(peak, running); await new Promise((r) => setTimeout(r, 5)); running--; return ok(c); };
    await runChunks({ chunks: chunks(9), call, wait: noWait });
    expect(peak).toBe(CONCURRENCY);
    peak = 0;
    await runChunks({ chunks: chunks(9), call, concurrency: 3, wait: noWait });
    expect(peak).toBe(3);
  });

  it("retries a failed chunk once and then succeeds", async () => {
    let calls = 0;
    const seen = [];
    const call = async (c) => { if (++calls === 1) throw err("timeout"); return ok(c); };
    const { states } = await runChunks({ chunks: chunks(1), call, wait: noWait, onUpdate: (s) => seen.push(s.c1.status) });
    expect(states.c1).toMatchObject({ status: "done", attempts: 2 });
    expect(seen).toEqual(expect.arrayContaining(["running", "retrying", "done"]));
  });

  it("marks a chunk failed after the retry also fails, and still finishes the others", async () => {
    const call = vi.fn(async (c) => { if (c.id === "c2") throw err("timeout"); return ok(c); });
    const { states } = await runChunks({ chunks: chunks(3), call, wait: noWait });
    expect(states.c2).toMatchObject({ status: "failed", attempts: 2 });
    expect(states.c1.status).toBe("done");
    expect(states.c3.status).toBe("done");
    expect(call.mock.calls.filter(([c]) => c.id === "c2")).toHaveLength(2);
  });

  it("does not retry or continue after a fatal error (sign-in, limit)", async () => {
    const call = vi.fn(async () => { throw err("limit", "Daily limit reached"); });
    const { states, fatal } = await runChunks({ chunks: chunks(6), call, wait: noWait });
    expect(isFatal(fatal)).toBe(true);
    expect(call.mock.calls.length).toBeLessThanOrEqual(CONCURRENCY);
    expect(Object.values(states).every((s) => s.status === "failed")).toBe(true);
  });

  it("cancel stops new chunks, aborts the running ones and reports cancelled", async () => {
    const ctl = new AbortController();
    const call = (c, { signal }) => new Promise((resolve, reject) => {
      if (c.id === "c1") setTimeout(() => ctl.abort(), 5);
      signal.addEventListener("abort", () => reject(err("cancelled")));
    });
    const { states, cancelled } = await runChunks({ chunks: chunks(5), call, signal: ctl.signal, wait: noWait });
    expect(cancelled).toBe(true);
    expect(Object.values(states).every((s) => s.status === "cancelled")).toBe(true);
  });

  it("a second run only does the chunks that did not finish", async () => {
    const first = await runChunks({ chunks: chunks(3), call: async (c) => { if (c.id === "c2") throw err("timeout"); return ok(c); }, wait: noWait });
    const call = vi.fn(async (c) => ok(c));
    const second = await runChunks({ chunks: chunks(3), states: first.states, call, wait: noWait });
    expect(call.mock.calls.map(([c]) => c.id)).toEqual(["c2"]);
    expect(Object.values(second.states).every((s) => s.status === "done")).toBe(true);
  });
});

describe("collect and progress", () => {
  it("merges markers in page order, de-duplicates and lists the pages that failed", async () => {
    const cs = chunks(4);
    const call = async (c) => {
      if (c.id === "c3") throw err("unreadable");
      return { date: c.id === "c4" ? "2026-01-09" : "2026-01-05", lab: c.id === "c2" ? "Fake Lab" : null, markers: [mk(`Fake ${c.id}`, 5, c.pages[0]), mk("Shared Marker", 7, c.pages[0])] };
    };
    const { states } = await runChunks({ chunks: cs, call, wait: noWait });
    const r = collect(cs, states);
    expect(r.complete).toBe(false);
    expect(r.failed.map((c) => c.id)).toEqual(["c3"]);
    expect(r.markers.map((m) => m.name)).toEqual(["Fake c1", "Shared Marker", "Fake c2", "Fake c4"]);
    expect(r.markers.find((m) => m.name === "Shared Marker").page).toBe(1); // first copy wins, keeps its page
    expect(r.date).toBe("2026-01-05"); // the date most chunks agree on
    expect(r.lab).toBe("Fake Lab");
  });

  it("progress counts done chunks and finds the active one", () => {
    const cs = chunks(4);
    const states = { c1: { status: "done" }, c2: { status: "done" }, c3: { status: "running" }, c4: { status: "queued" } };
    expect(progress(cs, states)).toMatchObject({ total: 4, done: 2, pct: 50 });
    expect(progress(cs, states).active.id).toBe("c3");
    expect(progress([], {}).pct).toBe(0);
  });
});

describe("mergeMarkers and pickDate", () => {
  it("de-duplicates known markers by key and unknown ones by name and value", () => {
    const a = [cleanMarker({ name: "Ferritin", value: 9 }), cleanMarker({ name: "Odd One", value: 1 })];
    const b = [cleanMarker({ name: "Ferritin", value: 10 }), cleanMarker({ name: "Odd One", value: 1 }), cleanMarker({ name: "Odd One", value: 2 })];
    const m = mergeMarkers([a, b]);
    expect(m.map((x) => `${x.key}:${x.value}`)).toEqual(["ferritin:9", "other:odd-one:1", "other:odd-one:2"]);
  });
  it("picks the most common valid date and ignores bad ones", () => {
    expect(pickDate(["2026-01-01", "2026-02-02", "2026-02-02", "bad", null])).toBe("2026-02-02");
    expect(pickDate([null, "nope"])).toBeNull();
  });
  it("keeps a marker's page and drops a nonsense page", () => {
    expect(cleanMarker({ name: "Iron", value: 1, page: 4 }).page).toBe(4);
    expect(cleanMarker({ name: "Iron", value: 1, page: -2 }).page).toBeUndefined();
    expect(cleanMarker({ name: "Iron", value: 1, page: "3" }).page).toBeUndefined();
  });
});
