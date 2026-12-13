import { describe, it, expect, vi, beforeEach } from "vitest";
const toast = vi.fn();
vi.mock("../src/hooks/use-toast", () => ({ toast: (o) => toast(o) }));
const { safeSetItem, isQuotaError, STORAGE_FULL } = await import("../src/utils/safeStorage.js");

const quota = () => Object.assign(new Error("full"), { name: "QuotaExceededError", code: 22 });
beforeEach(() => toast.mockReset());

describe("F-416: a full device is said out loud", () => {
  it("writes normally", () => {
    const store = { setItem: vi.fn() };
    safeSetItem("k", "v", store);
    expect(store.setItem).toHaveBeenCalledWith("k", "v");
    expect(toast).not.toHaveBeenCalled();
  });
  it("tells the person when storage is full, and still throws so callers know", async () => {
    await new Promise((r) => setTimeout(r, 3100)); // the notice is rate limited
    const store = { setItem: () => { throw quota(); } };
    expect(() => safeSetItem("k", "v", store)).toThrow();
    expect(toast).toHaveBeenCalledWith(STORAGE_FULL);
    expect(STORAGE_FULL.title).toMatch(/storage is full/i);
  }, 10000);
  it("does not claim 'full' for other errors (private mode)", () => {
    const store = { setItem: () => { throw Object.assign(new Error("denied"), { name: "SecurityError" }); } };
    expect(() => safeSetItem("k", "v", store)).toThrow();
    expect(toast).not.toHaveBeenCalled();
    expect(isQuotaError({ code: 22 })).toBe(true);
  });
});
