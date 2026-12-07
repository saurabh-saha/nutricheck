/* global process */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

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
  it("the extraction function requires sign-in and never logs content", () => {
    const fn = read("netlify/functions/health-extract.mjs");
    expect(fn).toMatch(/verifyFirebaseUser/);
    expect(fn).toMatch(/401/);
    expect(fn).not.toMatch(/console\./);
    expect(read("netlify/lib/healthExtract.mjs")).not.toMatch(/console\./);
  });
  it("health code never writes to device storage except the chosen person's id, and never tracks values", () => {
    for (const f of ["src/utils/health/store.js", "src/hooks/useHealth.js", "src/pages/Health.jsx"]) {
      const src = read(f);
      expect(src, f).not.toMatch(/track\(/);
      expect(src, f).not.toMatch(/console\./);
      expect(src, f).not.toMatch(/localStorage\.setItem\((?!PERSON_KEY)/);
    }
  });
});
