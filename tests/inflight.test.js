import { describe, it, expect } from "vitest";
import { shareInflight } from "../src/utils/inflight.js";

describe("shareInflight", () => {
  it("runs once for calls made while it is in flight", async () => {
    let calls = 0;
    const load = shareInflight(async () => { calls += 1; await new Promise((r) => setTimeout(r, 5)); return { n: calls }; });
    const [a, b] = await Promise.all([load(), load()]);
    expect(calls).toBe(1);
    expect(a).toBe(b);
  });
  it("asks again once the request has settled, so a read after a save is fresh", async () => {
    let calls = 0;
    const load = shareInflight(async () => ++calls);
    expect(await load()).toBe(1);
    expect(await load()).toBe(2);
  });
  it("does not share between different keys (users)", async () => {
    let who = "a", calls = 0;
    const load = shareInflight(async (name) => { calls += 1; await new Promise((r) => setTimeout(r, 5)); return name; }, () => who);
    const first = load("a");
    who = "b";
    const second = load("b");
    expect(await first).toBe("a");
    expect(await second).toBe("b");
    expect(calls).toBe(2);
  });
  it("clears after a failure and passes the error on", async () => {
    let calls = 0;
    const load = shareInflight(async () => { calls += 1; if (calls === 1) throw new Error("x"); return "ok"; });
    await expect(load()).rejects.toThrow("x");
    expect(await load()).toBe("ok");
  });
});
