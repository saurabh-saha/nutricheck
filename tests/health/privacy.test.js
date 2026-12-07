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
  it("there is no server-side extraction and no health code makes a network call", () => {
    for (const f of ["src/utils/health/store.js", "src/utils/health/paste.js", "src/utils/health/markers.js", "src/utils/health/rules.js", "src/hooks/useHealth.js", "src/pages/Health.jsx", "src/components/health/PasteResults.jsx"]) {
      expect(read(f), f).not.toMatch(/\bfetch\(|XMLHttpRequest|\.netlify|axios|sendBeacon/);
    }
    expect(existsSync(`${process.cwd()}/netlify/functions/health-extract.mjs`)).toBe(false);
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
