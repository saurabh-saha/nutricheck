/* global process */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";

const state = { uid: "u1", used: 0, quotaBlocked: null };
vi.mock("../../netlify/lib/guard.mjs", () => ({
  checkOrigin: () => true,
  verifyFirebaseUser: async () => { if (state.uid === "bad") throw new Error("bad"); return state.uid; },
  consumeDaily: async (_n, limit) => (state.used < limit ? (state.used++, true) : false),
  consumeQuota: async () => state.quotaBlocked,
  firstSeen: async () => true,
}));
const generate = vi.fn();
let aiOn = true;
vi.mock("../../netlify/lib/ai.mjs", () => ({ generate: (o) => generate(o), hasAI: () => aiOn }));
vi.mock("../../src/utils/firebaseConfig", () => ({ auth: { currentUser: { getIdToken: async () => "tok" } } }));

const { default: handler } = await import("../../netlify/functions/supplement-options.mjs");
const { sanitize, checkRequest, modelPrompt, suggest } = await import("../../netlify/lib/supplementOptions.mjs");
const client = await import("../../src/utils/health/supplementOptions.js");
const { COPY, allCopy } = await import("../../src/utils/health/copy.js");

const body = { nutrient: "vitaminD", country: "IN", form: "softgel" };
const call = (b, h = {}) => handler(new Request("https://x.test/.netlify/functions/supplement-options", { method: "POST", headers: { "Content-Type": "application/json", authorization: "Bearer t", ...h }, body: JSON.stringify(b) }), {});
const fake = (answer) => async ({ parse }) => parse(answer);
const good = JSON.stringify({ options: [
  { name: "Generic D3 softgels", form: "softgel", label: "Check D3 or D2 on the label." },
  { name: "Another D3 drops", form: "drops", label: "Check the amount per serving." },
] });

beforeEach(() => { state.uid = "u1"; state.used = 0; state.quotaBlocked = null; aiOn = true; generate.mockReset(); generate.mockImplementation(fake(good)); });

describe("request: exactly three fields, nothing personal", () => {
  it("the browser body and the model prompt carry only nutrient, country and form", () => {
    expect(Object.keys(client.requestBody({ ...body, name: "Asha", ferritin: 9, email: "a@b.c" })).sort()).toEqual(["country", "form", "nutrient"]);
    const p = modelPrompt(body);
    expect(p).toMatch(/Vitamin D/);
    expect(p).toMatch(/IN/);
    expect(p).not.toMatch(/ferritin|mg\/dL|@|name:/i);
  });
  it("the server rejects extra fields, unknown nutrients, bad countries and bad forms", () => {
    expect(checkRequest(body)).toBeNull();
    expect(checkRequest({ ...body, labValue: 9 })).not.toBeNull();
    expect(checkRequest({ ...body, nutrient: "steroids" })).not.toBeNull();
    expect(checkRequest({ ...body, country: "India" })).not.toBeNull();
    expect(checkRequest({ ...body, country: "in" })).not.toBeNull();
    expect(checkRequest({ ...body, form: "injection" })).not.toBeNull();
    expect(checkRequest(null)).not.toBeNull();
  });
  it("the model sees only the prompt built from those fields", async () => {
    await call(body);
    const sent = generate.mock.calls[0][0];
    expect(sent.parts).toHaveLength(1);
    expect(sent.parts[0].text).toBe(modelPrompt(body));
  });
  it("the browser sends exactly those fields to the function", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ options: [{ name: "X", form: "softgel", label: "y" }] }), { status: 200 }));
    await client.fetchOptions({ ...body, extra: "no" }, { fetchImpl });
    expect(Object.keys(JSON.parse(fetchImpl.mock.calls[0][1].body)).sort()).toEqual(["country", "form", "nutrient"]);
  });
});

describe("output validation and denylist", () => {
  it("keeps clean options, at most three, one per name", () => {
    const many = { options: Array.from({ length: 6 }, (_, i) => ({ name: `Product ${i}`, form: "capsule", label: "Check the form." })).concat([{ name: "product 0", form: "capsule", label: "dupe" }]) };
    expect(sanitize(many)).toHaveLength(3);
  });
  it("drops doses, claims, rankings, prices, links and unknown forms", () => {
    const bad = (o) => sanitize({ options: [{ form: "capsule", label: "Check the form.", ...o }] });
    expect(bad({ name: "D3 1000 IU" })).toBeNull();
    expect(bad({ name: "Plain D3", label: "Take 2 a day" })).toBeNull();
    expect(bad({ name: "Plain D3", label: "Helps cure fatigue" })).toBeNull();
    expect(bad({ name: "Best vitamin D" })).toBeNull();
    expect(bad({ name: "Plain D3", label: "You should take it with food" })).toBeNull();
    expect(bad({ name: "Plain D3", label: "Boosts immunity" })).toBeNull();
    expect(bad({ name: "Plain D3", label: "Only ₹199" })).toBeNull();
    expect(bad({ name: "Plain D3", label: "See https://x.test" })).toBeNull();
    expect(bad({ name: "Plain D3", form: "injection" })).toBeNull();
    expect(bad({ name: "Plain D3" })).not.toBeNull();
  });
  it("strips markup and rejects non-JSON or the wrong shape", () => {
    expect(sanitize({ options: [{ name: "<b>Plain D3</b>", form: "tablet", label: "Check the form." }] })[0].name).toBe("bPlain D3/b");
    expect(sanitize("not json")).toBeNull();
    expect(sanitize({ items: [] })).toBeNull();
    expect(sanitize({ options: [] })).toBeNull();
  });
});

describe("the function", () => {
  it("returns options for a signed-in user", async () => {
    const r = await call(body);
    expect(r.status).toBe(200);
    expect((await r.json()).options).toHaveLength(2);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
  });
  it("needs sign-in", async () => {
    state.uid = "bad";
    expect((await call(body)).status).toBe(401);
    state.uid = null;
    expect((await call(body)).status).toBe(401);
  });
  it("has a per-user daily limit", async () => {
    let last;
    for (let i = 0; i < 11; i++) last = await call(body);
    expect(last.status).toBe(429);
  });
  it("falls back cleanly with no AI key, a bad answer or a quota block", async () => {
    aiOn = false;
    expect((await call(body)).status).toBe(503);
    aiOn = true;
    generate.mockImplementation(fake("garbage"));
    expect((await call(body)).status).toBe(502);
    state.quotaBlocked = "Busy";
    expect((await call(body)).status).toBe(429);
  });
  it("no model call for a bad request", async () => {
    expect((await call({ ...body, nutrient: "x" })).status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });
  it("never logs the request or the answer", () => {
    for (const f of ["netlify/functions/supplement-options.mjs", "netlify/lib/supplementOptions.mjs"]) expect(readFileSync(`${process.cwd()}/${f}`, "utf8")).not.toMatch(/console\./);
  });
  it("suggest() returns a failure, not an exception, when the model fails", async () => {
    expect((await suggest(body, { generate: async () => null })).ok).toBe(false);
  });
});

describe("the page side", () => {
  it("country comes from the locale's region only, and a saved choice wins", () => {
    expect(client.countryFromLocale("en-IN")).toBe("IN");
    expect(client.countryFromLocale("en")).toBeNull();
    const mem = {}; const store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
    expect(client.rememberedCountry(store, { languages: ["en", "en-GB"] })).toBe("GB");
    client.rememberCountry("AU", store);
    expect(client.rememberedCountry(store, { languages: ["en-GB"] })).toBe("AU");
    expect(client.rememberedCountry(store, {})).toBe("AU");
    expect(client.rememberedCountry({ getItem: () => null }, { language: "en" })).toBeNull();
  });
  it("search links are plain web searches with no tracking or affiliate parameters", () => {
    const u = new URL(client.searchUrl("Generic D3", "IN"));
    expect([...u.searchParams.keys()]).toEqual(["q"]);
    expect(u.searchParams.get("q")).toMatch(/Generic D3 supplement India/);
  });
  it("generic label tips exist for every nutrient and never include a dose", () => {
    for (const n of ["vitaminD", "b12", "iron", "omega3", "calcium", "magnesium", "zinc", "vitaminC"]) for (const t of client.labelTips(n)) expect(t).not.toMatch(/\d\s?(mg|mcg|µg|iu|g)\b|take|should/i);
  });
  it("the cards are short, with one disclaimer block, and the sheet is wired in", () => {
    const src = readFileSync(`${process.cwd()}/src/components/health/MySupplements.jsx`, "utf8");
    expect(src).toMatch(/COPY\.ideas\.seeOptions/);
    expect(src).toMatch(/COPY\.ideas\.add/);
    expect(src).toMatch(/AccordionRow/); // same row as the food focuses
    expect((src.match(/COPY\.ideas\.disclaimer/g) || []).length).toBe(1); // once, in SupplementNotes at the bottom of the page
    expect(src).toMatch(/useState\(openOnLoad \? "mine" : null\); \/\/ collapsed on load/);
    expect(src).not.toMatch(/ideas\.often|ideas\.intro|ideas\.caution/);
    const sheet = readFileSync(`${process.cwd()}/src/components/health/SupplementOptionsSheet.jsx`, "utf8");
    expect(sheet).toMatch(/noopener noreferrer/);
    expect(sheet).toMatch(/O\.country/);
    expect(COPY.options.country).toBe("Based on your country, not your exact location.");
  });
  it("the new strings are in the copy file", () => { expect(allCopy().some((t) => /AI suggestions/.test(t))).toBe(true); });
});

describe("Food page rows", () => {
  it("food focuses, My supplements and the doctor ideas all use the one accordion row", () => {
    const ff = readFileSync(`${process.cwd()}/src/components/health/FoodFocus.jsx`, "utf8");
    expect(ff).toMatch(/export function AccordionRow/);
    expect(ff).toMatch(/aria-expanded=\{open\}/);
    expect((ff.match(/<AccordionRow/g) || []).length).toBe(1); // FocusRow reuses it
    const mine = readFileSync(`${process.cwd()}/src/components/health/MySupplements.jsx`, "utf8");
    expect((mine.match(/<AccordionRow/g) || []).length).toBe(2);
  });
});
