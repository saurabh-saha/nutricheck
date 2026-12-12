import { describe, it, expect, vi, beforeEach } from "vitest";

// The guard and the AI helper are replaced so the function runs without Firebase, Netlify Blobs or a network.
const state = { uid: "u1", usedReads: 0, seen: new Set(), quotaBlocked: null };
vi.mock("../../netlify/lib/guard.mjs", () => ({
  checkOrigin: () => true,
  verifyFirebaseUser: async () => { if (state.uid === "bad") throw new Error("bad token"); return state.uid; },
  consumeDaily: async (_name, limit) => (state.usedReads < limit ? (state.usedReads++, true) : false),
  consumeQuota: async () => state.quotaBlocked,
  forget: async (k) => void state.seen.delete(k),
  firstSeen: async (k) => (state.seen.has(k) ? false : (state.seen.add(k), true)),
}));
const generate = vi.fn();
vi.mock("../../netlify/lib/ai.mjs", () => ({ generate: (o) => generate(o), hasAI: () => true }));

const { default: handler } = await import("../../netlify/functions/health-parse.mjs");
const { parseText, checkText, modelPrompt, healthModels } = await import("../../netlify/lib/healthParse.mjs");
const { MAX_INPUT_CHARS } = await import("../../src/utils/health/limits.js");

const call = (body, headers = {}) => handler(new Request("https://x.test/.netlify/functions/health-parse", { method: "POST", headers: { "Content-Type": "application/json", authorization: "Bearer t", ...headers }, body: JSON.stringify(body) }), {});
const fakeModel = (answer) => async ({ parse }) => parse(answer);
const good = JSON.stringify({ date: "2026-02-02", lab: "Fake Lab", markers: [{ name: "Ferritin", value: 9, unit: "ng/mL", refLow: 30, refHigh: 400 }, { name: "Junk", value: "n/a" }] });
let n = 0;
const id = () => `paste-${String(++n).padStart(8, "0")}`;

beforeEach(() => { state.uid = "u1"; state.usedReads = 0; state.seen = new Set(); state.quotaBlocked = null; generate.mockReset(); generate.mockImplementation(fakeModel(good)); });

describe("parseText with a scripted fake model", () => {
  it("returns sanitised markers and how many lines were dropped", async () => {
    const r = await parseText("Ferritin 9 ng/mL", { generate: fakeModel(good) });
    expect(r.ok).toBe(true);
    expect(r.result.markers).toHaveLength(1);
    expect(r.result.markers[0]).toMatchObject({ key: "ferritin", flag: "low" });
    expect(r.result.dropped).toBe(1);
    expect(r.result.date).toBe("2026-02-02");
  });
  it("sanitises hostile output: markup in names, absurd lists, junk values", async () => {
    const hostile = JSON.stringify({ lab: "<script>x</script>", markers: [{ name: "<b>Iron</b>", value: 5 }, ...Array.from({ length: 400 }, (_, i) => ({ name: `Fake ${i}`, value: i }))] });
    const r = await parseText("Iron 5", { generate: fakeModel(hostile) });
    expect(r.result.markers).toHaveLength(150);
    expect(r.result.markers[0].key).toBe("iron");
    expect(JSON.stringify(r.result)).not.toContain("<");
  });
  it("asks for the standard schema and our names, gives the model the text, and its own caps", async () => {
    const g = vi.fn(fakeModel(good));
    await parseText("Fake text 123", { generate: g });
    const o = g.mock.calls[0][0];
    expect(o.parts[0].text).toContain("Fake text 123");
    expect(o.parts[0].text).toContain('"refLow":null');
    expect(o.parts[0].text).toContain("LDL cholesterol (mg/dL)");
    expect(o.parts).toHaveLength(1); // text only
    expect(o.firstCapMs).toBeGreaterThan(6000);
    expect(o.geminiModels).toEqual(healthModels());
    expect(modelPrompt("x")).toMatch(/Never include a patient name/);
  });
  it("says empty when the model found nothing, unreadable on junk, timeout when it timed out", async () => {
    expect((await parseText("x", { generate: fakeModel('{"markers":[]}') })).code).toBe("empty");
    expect((await parseText("x", { generate: fakeModel("sorry") })).code).toBe("unreadable");
    expect((await parseText("x", { generate: async ({ info }) => { info.errors = ["a: timed out", "b: timed out"]; return null; } })).code).toBe("timeout");
  });
  it("enforces the cap itself and never calls the model for an over-long or empty text", async () => {
    const g = vi.fn();
    const r = await parseText("a".repeat(MAX_INPUT_CHARS + 1), { generate: g });
    expect(r).toMatchObject({ ok: false, status: 413, code: "too_long" });
    expect(r.error).toMatch(/Remove about 1 characters/);
    expect((await parseText("   ", { generate: g })).code).toBe("bad_request");
    expect(g).not.toHaveBeenCalled();
    expect(checkText("a".repeat(MAX_INPUT_CHARS))).toBeNull();
  });
});

describe("the function", () => {
  it("needs a signed-in user", async () => {
    state.uid = null;
    expect((await call({ pasteId: id(), text: "Iron 5" })).status).toBe(401);
    state.uid = "bad";
    expect((await call({ pasteId: id(), text: "Iron 5" })).status).toBe(401);
    expect(generate).not.toHaveBeenCalled();
  });
  it("reads a paste and returns the result", async () => {
    const res = await call({ pasteId: id(), text: "Ferritin 9 ng/mL" });
    expect(res.status).toBe(200);
    expect((await res.json()).result.markers[0].key).toBe("ferritin");
  });
  it("rejects an over-cap paste on the server without spending a read or calling the model", async () => {
    const res = await call({ pasteId: id(), text: "a".repeat(MAX_INPUT_CHARS + 10) });
    expect(res.status).toBe(413);
    expect((await res.json()).code).toBe("too_long");
    expect(state.usedReads).toBe(0);
    expect(generate).not.toHaveBeenCalled();
  });
  it("counts one paste as one read, even when it is retried", async () => {
    const pasteId = id();
    await call({ pasteId, text: "Iron 5" });
    await call({ pasteId, text: "Iron 5" });
    expect(state.usedReads).toBe(1);
    await call({ pasteId: id(), text: "Iron 6" });
    expect(state.usedReads).toBe(2);
  });
  it("stops at the daily limit and at the app-wide limit with a clear message", async () => {
    state.usedReads = 5;
    const r = await call({ pasteId: id(), text: "Iron 5" });
    expect(r.status).toBe(429);
    expect((await r.json()).code).toBe("limit");
    state.usedReads = 0; state.quotaBlocked = "The app has reached its AI lookup limit for today.";
    expect((await (await call({ pasteId: id(), text: "Iron 5" })).json()).error).toMatch(/limit for today/);
    expect(generate).not.toHaveBeenCalled();
  });
  it("maps model failures to the real reason", async () => {
    generate.mockImplementation(async ({ info }) => { info.errors = ["m: timed out"]; return null; });
    const r = await call({ pasteId: id(), text: "Iron 5" });
    expect(r.status).toBe(504);
    expect((await r.json()).code).toBe("timeout");
  });
  it("rejects a missing or malformed paste id", async () => {
    expect((await call({ text: "Iron 5" })).status).toBe(400);
    expect((await call({ pasteId: "../x", text: "Iron 5" })).status).toBe(400);
  });
});

describe("F-303: a refused paste stays refused", () => {
  it("the 6th distinct paste is refused, and so is sending it again", async () => {
    for (let i = 0; i < 5; i++) expect((await call({ pasteId: id(), text: "Ferritin 9 ng/mL" })).status).toBe(200);
    const sixth = id();
    expect((await call({ pasteId: sixth, text: "Ferritin 9 ng/mL" })).status).toBe(429);
    expect((await call({ pasteId: sixth, text: "Ferritin 9 ng/mL" })).status).toBe(429);
  });
  it("a retry of a paste that was read is still free", async () => {
    const p = id();
    expect((await call({ pasteId: p, text: "Ferritin 9 ng/mL" })).status).toBe(200);
    expect(state.usedReads).toBe(1);
    expect((await call({ pasteId: p, text: "Ferritin 9 ng/mL" })).status).toBe(200);
    expect(state.usedReads).toBe(1);
  });
});

describe("F-304, F-305: results that are not plain numbers are never lost or invented", () => {
  const text = "CRP: <0.5 mg/L (0-5)\nUrine protein: Absent\nHaemoglobin: 130 g/L (120-150)";
  it("a limit like <0.5 is not kept as a measured 0.5; it is listed and counted", async () => {
    const model = JSON.stringify({ markers: [{ name: "CRP", value: 0.5, unit: "mg/L", refLow: 0, refHigh: 5 }, { name: "Haemoglobin", value: 130, unit: "g/L", refLow: 120, refHigh: 150 }], skipped: [] });
    const r = await parseText(text, { generate: fakeModel(model) });
    expect(r.result.markers.map((m) => m.key)).toEqual(["hemoglobin"]);
    expect(r.result.markers[0]).toMatchObject({ value: 130, unit: "g/L", low: 120, high: 150 });
    expect(r.result.dropped).toBe(1);
    expect(r.result.skipped.join(" ")).toMatch(/CRP/);
  });
  it("a qualitative result the model lists as skipped is counted, never dropped:0", async () => {
    const model = JSON.stringify({ markers: [{ name: "Haemoglobin", value: 130, unit: "g/L" }], skipped: ["Urine protein: Absent"] });
    const r = await parseText(text, { generate: fakeModel(model) });
    expect(r.result.skipped).toEqual(["Urine protein: Absent"]);
    expect(r.result.dropped).toBe(1);
  });
  it("a value that is also printed plainly is kept", async () => {
    const model = JSON.stringify({ markers: [{ name: "CRP", value: 0.5, unit: "mg/L" }] });
    const r = await parseText("CRP: 0.5 mg/L\nOther: <0.5", { generate: fakeModel(model) });
    expect(r.result.markers).toHaveLength(1);
  });
  it("the prompt tells the model to list them in skipped", () => { expect(modelPrompt("x")).toMatch(/"skipped"/); });
});
