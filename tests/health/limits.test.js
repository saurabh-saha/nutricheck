import { describe, it, expect } from "vitest";
import { MAX_INPUT_TOKENS, MAX_INPUT_CHARS, estimateTokens, capStatus, overCapMessage } from "../../src/utils/health/limits.js";
import { stripIdentifiers } from "../../src/utils/health/identifiers.js";
import { needsAi, parsePaste } from "../../src/utils/health/paste.js";

describe("input cap", () => {
  it("is about 6000 tokens, 20,000 characters, estimated as chars / 3.5", () => {
    expect(MAX_INPUT_TOKENS).toBe(6000);
    expect(MAX_INPUT_CHARS).toBe(21000);
    expect(estimateTokens("a".repeat(35))).toBe(10);
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens(undefined)).toBe(0);
  });
  it("is over only above the cap and says by how much", () => {
    expect(capStatus("a".repeat(MAX_INPUT_CHARS)).over).toBe(false);
    const s = capStatus("a".repeat(MAX_INPUT_CHARS + 500));
    expect(s).toMatchObject({ over: true, overChars: 500, max: 6000 });
    expect(capStatus("a".repeat(100)).pct).toBeLessThan(5);
    expect(capStatus("a".repeat(MAX_INPUT_CHARS * 3)).pct).toBe(100);
  });
  it("the over-cap message says how much to trim or to paste in parts", () => {
    const m = overCapMessage("a".repeat(MAX_INPUT_CHARS + 700));
    expect(m).toMatch(/limit is 6,000/);
    expect(m).toMatch(/Remove about 700 characters/);
    expect(m).toMatch(/in 2 parts/);
  });
});

describe("stripIdentifiers", () => {
  const raw = ["Patient NAME : Fake Person", "Mr Fake Person", "DOB/Age/Gender : 30 Y/Male", "Phone: 98765 43210", "Report for fake.person@example.com", "Ref no 1234567890123", "Ferritin 12 ng/mL 30 - 400", "Referred BY : Self", "Hemoglobin 14.3 g/dL 13 - 17"].join("\n");
  const out = stripIdentifiers(raw);
  it("drops identifier lines and keeps results", () => {
    expect(out.text).toContain("Ferritin 12 ng/mL 30 - 400");
    expect(out.text).toContain("Hemoglobin 14.3 g/dL 13 - 17");
    expect(out.text).not.toMatch(/Fake Person|DOB|Phone|Referred/);
  });
  it("replaces emails and long numbers inside other lines", () => {
    expect(out.text).not.toContain("example.com");
    expect(out.text).not.toContain("1234567890123");
    expect(out.text).toContain("[removed]");
  });
  it("tells the person what was removed", () => {
    expect(out.removed.length).toBeGreaterThanOrEqual(6);
    expect(out.removed.join(" ")).toContain("Patient NAME");
  });
  it("leaves clean text alone and survives empty input", () => {
    expect(stripIdentifiers("Iron 40 µg/dL 60 - 170").removed).toEqual([]);
    expect(stripIdentifiers(undefined)).toEqual({ text: "", removed: [] });
  });
});

describe("when the AI is offered", () => {
  it("not for a paste the on-device reader reads fully", () => {
    expect(needsAi(parsePaste('{"markers":[{"name":"Iron","value":40,"unit":"µg/dL"}]}'))).toBe(false);
    expect(needsAi(parsePaste("| Test | Result |\n|---|---|\n| Iron | 40 |"))).toBe(false);
  });
  it("yes for raw report text, for partly unreadable pastes and for an empty read", () => {
    expect(needsAi(parsePaste("Hemoglobin was fine.\nPlease consult your doctor."))).toBe(true);
    expect(needsAi(parsePaste("Iron: 40 µg/dL\nVitamin D: low"))).toBe(true);
    expect(needsAi(parsePaste(""))).toBe(true);
    expect(needsAi(null)).toBe(false);
  });
});
