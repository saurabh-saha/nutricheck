import { describe, it, expect } from "vitest";
import { itemsToLines, stripIdentity, hasTextLayer, chunkPages, pageLabel } from "../../src/utils/health/chunks.js";

const item = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y] });

describe("itemsToLines", () => {
  it("joins items on one row left to right and puts the top of the page first", () => {
    const lines = itemsToLines([item("mg/dL", 300, 700), item("Fake Test", 10, 700), item("Heading", 10, 780), item("5.1", 200, 701)]);
    expect(lines).toEqual(["Heading", "Fake Test 5.1 mg/dL"]);
  });
  it("ignores blanks and survives junk", () => {
    expect(itemsToLines([item(" ", 1, 1), null, {}, undefined])).toEqual([]);
    expect(itemsToLines(undefined)).toEqual([]);
  });
});

describe("stripIdentity", () => {
  it("removes patient and visit lines before anything is sent", () => {
    const lines = ["Patient NAME : Fake Person", "DOB/Age/Gender : 30 Y/Male", "Patient ID / UHID : 000", "Referred BY : Self", "Barcode NO : 123", "Report Date : Jan 01, 2026", "Page 3 of 15", "Booking Centre :- Fake", "Ferritin 12 ng/mL 30 - 400", "Hemoglobin 14 g/dL 13 - 17"];
    expect(stripIdentity(lines)).toEqual(["Ferritin 12 ng/mL 30 - 400", "Hemoglobin 14 g/dL 13 - 17"]);
  });
  it("keeps test lines that merely start with a similar word", () => {
    expect(stripIdentity(["Namaste Test 5"]).length).toBe(1);
  });
});

describe("hasTextLayer", () => {
  it("is false for a scan with almost no text", () => {
    expect(hasTextLayer(["", " 3 "])).toBe(false);
    expect(hasTextLayer(["Hemoglobin 14.3 g/dL 13.0 - 17.0", "RBC Count 4.5 10^6/ul 4.5 - 5.5"])).toBe(true);
  });
});

// A made-up table: name, method, then value / unit / range on following lines.
const row = (i) => [`Fake Test ${i}`, "Fake method", `${i}.5 mg/dL`, "1.0 - 99.0"];
const page = (n, rows) => ({ page: n, lines: Array.from({ length: rows }, (_, i) => row(i)).flat() });

describe("chunkPages", () => {
  it("groups small pages together up to the size and labels every page", () => {
    const chunks = chunkPages([page(1, 5), page(2, 5), page(3, 5)], 4000);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].pages).toEqual([1, 3]);
    expect(chunks[0].text).toContain("=== Page 2 ===");
    expect(chunks[0].kind).toBe("text");
  });
  it("starts a new chunk when the next page would not fit, and keeps ids and page order", () => {
    const chunks = chunkPages([page(1, 30), page(2, 30), page(3, 30)], 1500);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((c) => c.id)).toEqual(chunks.map((_, i) => `c${i + 1}`));
    const firsts = chunks.map((c) => c.pages[0]);
    expect([...firsts].sort((a, b) => a - b)).toEqual(firsts);
    for (const c of chunks) expect(c.chars).toBeLessThanOrEqual(1500 + 200);
  });
  it("never cuts a test row apart when a single page is too long", () => {
    const chunks = chunkPages([page(1, 80)], 800);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) {
      const lines = c.text.split("\n").filter((l) => !l.startsWith("==="));
      expect(lines[0]).toMatch(/^Fake Test \d+$/); // starts at a row name
      expect(lines.length % 4).toBe(0); // whole rows only: name, method, value, range
    }
    const all = chunks.flatMap((c) => c.text.split("\n")).filter((l) => !l.startsWith("==="));
    expect(all).toHaveLength(80 * 4); // nothing lost, nothing repeated
  });
  it("never starts a chunk on a value or range line", () => {
    const lines = Array.from({ length: 200 }, (_, i) => (i % 3 === 0 ? `Name ${i}` : i % 3 === 1 ? `${i}.2 U/L` : `< ${i}`));
    for (const c of chunkPages([{ page: 1, lines }], 300)) {
      const first = c.text.split("\n").filter((l) => !l.startsWith("==="))[0];
      expect(first).toMatch(/^Name /);
    }
  });
  it("skips empty pages and handles no pages", () => {
    expect(chunkPages([{ page: 1, lines: [] }])).toEqual([]);
    expect(chunkPages([])).toEqual([]);
  });
  it("labels pages", () => {
    expect(pageLabel([3, 3])).toBe("page 3");
    expect(pageLabel([3, 5])).toBe("pages 3 to 5");
  });
});
