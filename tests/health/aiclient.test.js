import { describe, it, expect, vi } from "vitest";
vi.mock("../../src/utils/firebaseConfig", () => ({ auth: { currentUser: { getIdToken: async () => "t" } } }));
const { parseWithAi, parseWithRetry, explain } = await import("../../src/utils/health/api.js");
const { MAX_INPUT_CHARS } = await import("../../src/utils/health/limits.js");

const err = (code, message = code) => Object.assign(new Error(message), { code });
const noWait = () => Promise.resolve();
const resp = (status, body) => ({ ok: status < 400, status, json: async () => body });

describe("parseWithAi", () => {
  it("does not call the network when the paste is over the cap", async () => {
    const fetchImpl = vi.fn();
    await expect(parseWithAi("a".repeat(MAX_INPUT_CHARS + 5), { pasteId: "p", fetchImpl })).rejects.toMatchObject({ code: "too_long" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("sends only the text and the paste id with the sign-in token", async () => {
    const fetchImpl = vi.fn(async () => resp(200, { result: { markers: [], date: null } }));
    await parseWithAi("Iron 5", { pasteId: "paste-0001", fetchImpl });
    const [, init] = fetchImpl.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({ pasteId: "paste-0001", text: "Iron 5" });
    expect(init.headers.Authorization).toBe("Bearer t");
  });
  it("turns server answers into coded errors", async () => {
    const f = (status, body) => parseWithAi("Iron 5", { pasteId: "p", fetchImpl: async () => resp(status, body) });
    await expect(f(429, { error: "Daily limit", code: "limit" })).rejects.toMatchObject({ code: "limit" });
    await expect(f(504, { error: "slow", code: "timeout" })).rejects.toMatchObject({ code: "timeout" });
    await expect(parseWithAi("Iron 5", { pasteId: "p", fetchImpl: async () => { throw new TypeError("offline"); } })).rejects.toMatchObject({ code: "network" });
  });
  it("a cancel is a cancel, not a failure", async () => {
    const c = new AbortController();
    const fetchImpl = (_u, { signal }) => new Promise((_, rej) => signal.addEventListener("abort", () => rej(new Error("aborted"))));
    const p = parseWithAi("Iron 5", { pasteId: "p", signal: c.signal, fetchImpl });
    await new Promise((r) => setTimeout(r, 5));
    c.abort();
    await expect(p).rejects.toMatchObject({ code: "cancelled" });
  });
});

describe("parseWithRetry", () => {
  it("retries once on a timeout and reports reading then retrying", async () => {
    let n = 0;
    const seen = [];
    const out = await parseWithRetry(async () => { if (++n === 1) throw err("timeout"); return "ok"; }, { onStatus: (s) => seen.push(s), wait: noWait });
    expect(out).toBe("ok");
    expect(seen).toEqual(["reading", "retrying"]);
  });
  it("gives up after the one retry", async () => {
    const call = vi.fn(async () => { throw err("unreadable"); });
    await expect(parseWithRetry(call, { wait: noWait })).rejects.toMatchObject({ code: "unreadable" });
    expect(call).toHaveBeenCalledTimes(2);
  });
  it("never retries sign-in, limit, too-long or empty", async () => {
    for (const code of ["auth", "limit", "too_long", "empty", "cancelled"]) {
      const call = vi.fn(async () => { throw err(code); });
      await expect(parseWithRetry(call, { wait: noWait })).rejects.toMatchObject({ code });
      expect(call).toHaveBeenCalledTimes(1);
    }
  });
});

describe("explain", () => {
  it("says what really happened", () => {
    expect(explain(err("timeout"))).toMatch(/too long/);
    expect(explain(err("empty"))).toMatch(/no test results/);
    expect(explain(err("auth"))).toMatch(/sign in/i);
    expect(explain(err("limit", "You can read 5 pastes a day."))).toBe("You can read 5 pastes a day.");
    expect(explain(err("too_long", "Remove about 10 characters"))).toMatch(/Remove about/);
    expect(explain(err("network"))).toMatch(/connection/i);
  });
});
