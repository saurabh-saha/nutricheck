import { describe, it, expect } from "vitest";
import { initialIsDark, readInitialIsDark } from "../src/utils/theme.js";

describe("F-426: first-visit theme", () => {
  it("follows the OS when nothing is saved", () => {
    expect(initialIsDark(null, { light: true, dark: false })).toBe(false);
    expect(initialIsDark(null, { light: false, dark: true })).toBe(true);
  });
  it("falls back to dark when the OS does not say", () => { expect(initialIsDark(null, {})).toBe(true); });
  it("a saved choice always wins", () => {
    expect(initialIsDark("light", { dark: true })).toBe(false);
    expect(initialIsDark("dark", { light: true })).toBe(true);
  });
  it("reads storage and matchMedia", () => {
    const win = { matchMedia: (q) => ({ matches: q.includes("light") }) };
    expect(readInitialIsDark({ getItem: () => null }, win)).toBe(false);
    expect(readInitialIsDark({ getItem: () => "dark" }, win)).toBe(true);
    expect(readInitialIsDark({ getItem: () => { throw new Error("x"); } }, {})).toBe(true);
  });
});
