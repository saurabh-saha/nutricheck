/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(`${process.cwd()}/${p}`, "utf8");

describe("privacy guards (static)", () => {
  it("Firestore rules keep health data owner-only", () => {
    const rules = read("firebase/qa-firestore.rules");
    for (const path of ["healthMeta", "healthPeople"]) {
      const block = rules.slice(rules.indexOf(`/users/{uid}/${path}`));
      expect(block.slice(0, 400)).toMatch(/request\.auth\.uid == uid/);
    }
    expect(rules).not.toMatch(/allow [a-z, ]+: if true/);
  });
  it("only the explicit AI path makes a network call, and only with text", () => {
    for (const f of ["src/utils/health/store.js", "src/utils/health/paste.js", "src/utils/health/markers.js", "src/utils/health/rules.js", "src/utils/health/identifiers.js", "src/utils/health/limits.js", "src/hooks/useHealth.js", "src/pages/Health.jsx", "src/components/health/PasteResults.jsx"]) {
      expect(read(f), f).not.toMatch(/\bfetch\(|XMLHttpRequest|\.netlify|axios|sendBeacon/);
    }
    expect(read("src/utils/health/api.js")).toMatch(/health-parse/);
    expect(existsSync(`${process.cwd()}/netlify/functions/health-extract.mjs`)).toBe(false);
  });
  it("the AI function requires sign-in, takes text only, and logs nothing", () => {
    const fn = read("netlify/functions/health-parse.mjs");
    expect(fn).toMatch(/verifyFirebaseUser/);
    expect(fn).toMatch(/401/);
    expect(fn).not.toMatch(/console\./);
    expect(fn).not.toMatch(/inlineData|mimeType|image|pdf/i);
    expect(read("netlify/lib/healthParse.mjs")).not.toMatch(/console\./);
  });
  it("health code never writes to device storage except the chosen person's id, and never tracks values", () => {
    for (const f of ["src/utils/health/store.js", "src/utils/health/paste.js", "src/hooks/useHealth.js", "src/pages/Health.jsx", "src/components/health/PasteResults.jsx"]) {
      const src = read(f);
      expect(src, f).not.toMatch(/track\(/);
      expect(src, f).not.toMatch(/console\./);
      expect(src, f).not.toMatch(/localStorage\.setItem\((?!PERSON_KEY)/);
    }
  });
});
