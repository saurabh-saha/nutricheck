import { describe, it, expect } from "vitest";
import { pullDistance, pullPhase, ptrEnabled, canStartPull, isMostlyHorizontal, PTR_THRESHOLD, PTR_MAX } from "../src/utils/pullToRefresh.js";

describe("pullDistance", () => {
  it("is 0 for upward and tiny drags", () => {
    expect(pullDistance(-50)).toBe(0);
    expect(pullDistance(0)).toBe(0);
    expect(pullDistance(8)).toBe(0);
  });
  it("damps the finger movement", () => {
    expect(pullDistance(48)).toBe(20);
  });
  it("is capped", () => {
    expect(pullDistance(5000)).toBe(PTR_MAX);
  });
});

describe("pullPhase", () => {
  it("goes idle, pulling, ready at the threshold", () => {
    expect(pullPhase(0)).toBe("idle");
    expect(pullPhase(PTR_THRESHOLD - 1)).toBe("pulling");
    expect(pullPhase(PTR_THRESHOLD)).toBe("ready");
    expect(pullPhase(PTR_MAX)).toBe("ready");
  });
  it("needs a long enough finger drag to reach ready", () => {
    expect(pullPhase(pullDistance(100))).toBe("pulling");
    expect(pullPhase(pullDistance(160))).toBe("ready");
  });
});

describe("ptrEnabled", () => {
  it("needs installed mode and touch", () => {
    expect(ptrEnabled({ standalone: true, touch: true })).toBe(true);
    expect(ptrEnabled({ standalone: true, touch: false })).toBe(false);
    expect(ptrEnabled({ standalone: false, touch: true })).toBe(false);
  });
});

describe("canStartPull", () => {
  const ok = { scrollY: 0, touches: 1, blocked: false, busy: false };
  it("starts only at the very top with one finger and nothing in the way", () => {
    expect(canStartPull(ok)).toBe(true);
    expect(canStartPull({ ...ok, scrollY: 1 })).toBe(false);
    expect(canStartPull({ ...ok, touches: 2 })).toBe(false);
    expect(canStartPull({ ...ok, blocked: true })).toBe(false);
    expect(canStartPull({ ...ok, busy: true })).toBe(false);
  });
  it("treats rubber-band negative scroll as the top", () => {
    expect(canStartPull({ ...ok, scrollY: -12 })).toBe(true);
  });
});

describe("isMostlyHorizontal", () => {
  it("compares the two axes", () => {
    expect(isMostlyHorizontal(30, 10)).toBe(true);
    expect(isMostlyHorizontal(5, 40)).toBe(false);
  });
});
