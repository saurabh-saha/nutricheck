import { describe, it, expect, vi } from "vitest";
import { withTimeout } from "../src/utils/withTimeout.js";

describe("withTimeout (F-100, F-102: an offline Firestore write never rejects)", () => {
  it("passes a result through", async () => { await expect(withTimeout(Promise.resolve(7), 50)).resolves.toBe(7); });
  it("passes an error through", async () => { await expect(withTimeout(Promise.reject(new Error("x")), 50)).rejects.toThrow("x"); });
  it("rejects a write that never settles", async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise(() => {}), 1000);
    const check = expect(p).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(1001);
    await check;
    vi.useRealTimers();
  });
});
