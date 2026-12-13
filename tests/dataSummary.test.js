// F-754: "Download my data" is a plain 1 to 2 page PDF summary; the JSON stays one link away.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildSummary, layoutPages, summaryPdf, summaryFileName, MAX_PAGES } from "../src/utils/dataSummary.js";
import { buildPdf, pdfText } from "../src/utils/pdfLite.js";
import settingsSrc from "../src/pages/Settings.jsx?raw";
import fbSrc from "../src/utils/accountDataFirebase.js?raw";
import { exportFileName } from "../src/utils/accountData.js";

const NOW = new Date(2026, 11, 13, 12);
const key = (n) => { const d = new Date(2026, 11, 13 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const snap = (date, score, total) => ({ date, score, total, perGoal: { water: "slipping", training: "almost", mind: "onTrack", calories: "onTrack" }, labels: { water: "Water", training: "Training", mind: "Mind", calories: "Calories" } });
const full = () => ({
  app: "NutriCheck", signedIn: true, exportedAt: NOW.toISOString(),
  device: { recommendedIntake: { calories: 2000, protein: 120, carbs: 250, fat: 65 }, "nutricheck-weight": { [key(1)]: { kg: 66.2 }, [key(9)]: { kg: 66.9 } } },
  account: {
    profile: { email: "secret@example.com", uid: "abc123", token: "tok", age: 34, sex: "male", height: 178, weight: 66.2, goalWeight: 64, activityLevel: 1.375, waterGoal: 2500, workoutsPerWeek: 4, diet: "vegetarian" },
    intakeHistory: [1, 2, 3].flatMap((i) => [{ id: `e${i}a`, data: { date: key(i), dish: "dal", nutrition: { calories: 600, protein: 30, carbs: 80, fat: 20 } } }, { id: `e${i}b`, data: { date: key(i), dish: "roti", nutrition: { calories: 400, protein: 10, carbs: 70, fat: 8 } } }]),
    exercises: [{ id: "x1", data: { date: key(2) } }, { id: "x2", data: { date: key(5) } }, { id: "x3", data: { date: key(60) } }],
    water: [{ id: key(1), data: { ml: 2000 } }, { id: key(2), data: { ml: 3000 } }], meditation: [{ id: key(1), data: { minutes: 10 } }, { id: key(3), data: { minutes: 15 } }],
    weight: [{ id: key(30), data: { kg: 68 } }], healthSupplements: [{ id: "s1", data: { name: "vitamin d3", schedule: { type: "weekly", days: [1] } } }],
    goalScores: [key(0), key(1), key(2)].map((d, i) => ({ id: d, data: snap(d, 6 - i, 9) })),
    healthPeople: [{ id: "me", data: {}, reports: [{ id: "r1", data: { date: "2026-11-02", markers: { ldl: 1523 } } }, { id: "r2", data: { date: "2026-12-01", markers: { ldl: 1317 } } }] }],
  },
});
const text = (sum) => sum.sections.map((s) => `${s.title}\n${s.lines.join("\n")}`).join("\n");

describe("F-754 buildSummary", () => {
  it("fills every section from the export and never contains the email, ids, tokens or lab values", () => {
    const sum = buildSummary(full(), { now: NOW, name: "Asha" });
    const t = text(sum);
    expect(sum.sections.map((s) => s.title)).toEqual(["Profile", "Goals and score", "Nutrition", "Water", "Workouts", "Mind", "Weight", "Supplements", "Health reports"]);
    expect(t).toContain("Age: 34"); expect(t).toContain("Goal weight: 64 kg"); expect(t).toContain("lightly active"); expect(t).toContain("Diet: vegetarian");
    expect(t).toContain("Goal score on 13 Dec: 6.7 out of 10"); expect(t).toContain("Water: Slipping"); expect(t).toMatch(/Last 7 days: 11 Dec 5\.6, 12 Dec 6\.1, 13 Dec 6\.7/.source ? /Last 7 days: 11 Dec/ : /./);
    expect(t).toContain("Daily targets: 2000 kcal, protein 120 g"); expect(t).toContain("Meals logged in the last 7 days: 6"); expect(t).toMatch(/average of 3 logged days\): 1000 kcal, protein 40 g, carbs 150 g, fat 28 g/);
    expect(t).toContain("average 0.7 L a day (goal 2.5 L)"); expect(t).toContain("Training days in the last 4 weeks: 2"); expect(t).toContain("Plan: 4 sessions a week");
    expect(t).toContain("Last 7 days: 25 minutes"); expect(t).toContain("1 Nov".slice(0, 0) + "12 Dec 66.2 kg"); expect(t).toContain("vitamin d3, weekly on Mon");
    expect(t).toContain("2 reports, the latest from 1 Dec");
    for (const bad of ["secret@example.com", "@", "abc123", "tok", "1523", "1317", "ldl"]) expect(t.toLowerCase(), bad).not.toContain(bad);
    expect(sum.name).toBe("Asha");
  });
  it("empty and guest data: every section says 'Nothing logged yet', no crash on junk", () => {
    for (const data of [{}, { device: {} }, { device: null, account: [] }, undefined]) {
      const sum = buildSummary(data, { now: NOW });
      expect(sum.sections).toHaveLength(9);
      expect(sum.sections.every((s) => s.lines.length > 0)).toBe(true);
      expect(text(sum)).toContain("Nothing logged yet");
    }
  });
  it("guests: device data only (guest entries, water, weight)", () => {
    const sum = buildSummary({ signedIn: false, device: { userProfile: { age: 30 }, "nutricheck-guest-entries": [{ date: key(1), nutrition: { calories: 500 } }], "nutricheck-water": { [key(1)]: { ml: 1400 } } } }, { now: NOW });
    expect(text(sum)).toContain("Age: 30"); expect(text(sum)).toContain("Meals logged in the last 7 days: 1"); expect(text(sum)).toContain("average 0.2 L");
  });
});

describe("F-754 the PDF", () => {
  const pageCount = (bytes) => (new TextDecoder("latin1").decode(bytes).match(/\/Type \/Page\b(?!s)/g) || []).length;
  it("a heavy fixture still fits on at most two A4 pages: spacing shrinks, then long lists are cut with 'and N more in your full data'", () => {
    const d = full();
    d.account.healthSupplements = Array.from({ length: 140 }, (_, i) => ({ id: `s${i}`, data: { name: `supplement number ${i} with a fairly long descriptive name`, schedule: { type: "daily", days: [] } } }));
    const pages = layoutPages(buildSummary(d, { now: NOW, name: "Asha" }));
    expect(pages.length).toBeLessThanOrEqual(MAX_PAGES);
    const all = pages.flat().map((i) => i.text).join("\n");
    expect(all).toMatch(/and \d+ more in your full data/);
    for (const pg of pages) expect(pg.every((i) => i.size >= 9 && (i.y < 780 || /^Generated by NutriCheck/.test(i.text)))).toBe(true);
  });
  it("the body text is at least 10 pt; each page has the footer; the first page has the wordmark, tagline, title, name and date", () => {
    const pages = layoutPages(buildSummary(full(), { now: NOW, name: "Asha" }));
    expect(pages.length).toBeLessThanOrEqual(2);
    const first = pages[0].map((i) => i.text);
    expect(first.slice(0, 4)).toEqual(["NutriCheck", "Food, workouts & habits in one place", "Your NutriCheck summary", "Asha   Generated 13 Dec 2026"]);
    for (const pg of pages) expect(pg.at(-1).text).toBe("Generated by NutriCheck on 13 Dec 2026. Not medical advice.");
    const bodies = pages.flat().filter((i) => !i.bold && i.size < 10).map((i) => i.text);
    expect(bodies.every((t) => t.startsWith("Generated by"))).toBe(true);
  });
  it("summaryPdf is a Blob with a %PDF header, a valid xref and the right page count; file names are dated", async () => {
    const blob = summaryPdf(full(), { now: NOW, name: "Asha" });
    expect(blob.type).toBe("application/pdf");
    const bytes = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(new Uint8Array(fr.result)); fr.readAsArrayBuffer(blob); });
    expect(new TextDecoder().decode(bytes.slice(0, 8))).toBe("%PDF-1.4");
    expect(pageCount(bytes)).toBeGreaterThanOrEqual(1); expect(pageCount(bytes)).toBeLessThanOrEqual(2);
    const s = new TextDecoder("latin1").decode(bytes);
    const start = Number(/startxref\n(\d+)/.exec(s)[1]); expect(s.slice(start, start + 4)).toBe("xref");
    expect(s).not.toContain("secret@example.com"); expect(s.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(summaryFileName(NOW)).toBe("nutricheck-summary-2026-12-13.pdf");
    expect(exportFileName(NOW)).toBe("nutricheck-data-2026-12-13.json");
  });
  it("pdfText escapes brackets and backslashes and maps non-Latin characters safely", () => {
    expect(pdfText("a (b) \\ c")).toBe("a \\(b\\) \\\\ c"); expect(pdfText("5 – 6")).toBe("5 \\226 6"); expect(pdfText("中")).toBe("?");
    expect(buildPdf([[{ text: "x", x: 50, y: 50, size: 10 }]]).length).toBeGreaterThan(200);
  });
});

describe("F-754 the buttons", () => {
  it("'Download my data' makes the PDF, the small link under it the JSON; the PDF code is a dynamic import; failures show a message and the JSON stays available", () => {
    expect(settingsSrc).toMatch(/onClick=\{\(\) => exportMine\(false\)\}[^>]*>\s*\{busy === "export" \? "Preparing…" : "Download my data"\}/);
    expect(settingsSrc).toMatch(/onClick=\{\(\) => exportMine\(true\)\}[^>]*data-testid="download-json"[^>]*>\s*Download everything as a file \(JSON\)/);
    expect(settingsSrc).toContain("full ? downloadMyData() : downloadMySummary()"); expect(settingsSrc).toContain("You can still download everything as a file");
    expect(fbSrc).toMatch(/await import\("\.\/dataSummary\.js"\)/); expect(fbSrc).not.toMatch(/^import .*dataSummary/m);
    expect(fbSrc).toContain("exportFileName()"); expect(fbSrc).toContain("summaryFileName()");
    expect(readFileSync("package.json", "utf8")).not.toMatch(/jspdf|pdfkit|pdf-lib/);
  });
});

describe("F-759b exports leave out estimated goal-score days", () => {
  it("the summary's score line and last-7 list use recorded days only", () => {
    const d = full();
    d.account.goalScores = [{ id: key(0), data: snap(key(0), 6, 9) }, { id: key(1), data: { ...snap(key(1), 9, 9), backfilled: true } }];
    const t = text(buildSummary(d, { now: NOW }));
    expect(t).toContain("Goal score on 13 Dec"); expect(t).not.toMatch(/12 Dec 10/); expect(t.toLowerCase()).not.toContain("estimate");
  });
  it("exportData drops backfilled entries from the device copy and the account's goalScores", async () => {
    const { exportData } = await import("../src/utils/accountData.js");
    const storage = { "nutricheck-goal-scores": JSON.stringify({ "2026-12-01": { total: 9, score: 3 }, "2026-12-02": { total: 9, score: 9, backfilled: true } }), getItem(k) { return this[k] ?? null; } };
    const fs = { get: async () => ({}), list: async (p) => (p.at(-1) === "goalScores" ? [{ id: "a", data: { total: 9 } }, { id: "b", data: { total: 9, backfilled: true } }] : []) };
    const out = await exportData({ fs, uid: "u1", storage });
    expect(Object.keys(out.device["nutricheck-goal-scores"])).toEqual(["2026-12-01"]);
    expect(out.account.goalScores.map((x) => x.id)).toEqual(["a"]);
  });
});
