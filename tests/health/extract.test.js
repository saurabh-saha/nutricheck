import { describe, it, expect, vi } from "vitest";
import { extractChunk, checkChunk, MAX_TEXT_CHARS, MAX_IMAGE_BASE64, TEXT_PROMPT, healthModels } from "../../netlify/lib/healthExtract.mjs";

// A scripted fake model with the shape of generate() in netlify/lib/ai.mjs: it hands its text to `parse`, or reports why it failed.
const fakeModel = (text) => vi.fn(async ({ parse }) => parse(text));
const failing = (errors) => vi.fn(async ({ info }) => { info.errors = errors; return null; });
const chunk = { text: "=== Page 2 ===\nFake Marker 5 mg/dL 1 - 10" };

describe("extractChunk with a scripted model", () => {
  it("returns cleaned markers with their page", async () => {
    const generate = fakeModel(JSON.stringify({ reportDate: "2026-02-02", lab: "Fake Lab", markers: [{ name: "Ferritin", value: 9, unit: "ng/mL", low: 30, high: 400, page: 2 }] }));
    const r = await extractChunk(chunk, { generate });
    expect(r.ok).toBe(true);
    expect(r.result.markers[0]).toMatchObject({ key: "ferritin", flag: "low", page: 2 });
  });
  it("treats a part with no results as fine (a notes page), not a failure", async () => {
    const r = await extractChunk(chunk, { generate: fakeModel('{"reportDate":null,"lab":null,"markers":[]}') });
    expect(r).toMatchObject({ ok: true, result: { markers: [] } });
  });
  it("sends text with the rules, or an image with its type", async () => {
    const g1 = fakeModel('{"markers":[]}');
    await extractChunk(chunk, { generate: g1 });
    expect(g1.mock.calls[0][0].parts[0].text).toContain(chunk.text);
    expect(g1.mock.calls[0][0].parts[0].text).toMatch(/NEVER include the patient/);
    const g2 = fakeModel('{"markers":[]}');
    await extractChunk({ image: { data: "QUJD", mimeType: "image/jpeg" } }, { generate: g2 });
    expect(g2.mock.calls[0][0].parts[1].inlineData).toEqual({ data: "QUJD", mimeType: "image/jpeg" });
  });
  it("gives the extraction its own longer cap and a long-document model, not the chat defaults", async () => {
    const g = fakeModel('{"markers":[]}');
    await extractChunk(chunk, { generate: g });
    const o = g.mock.calls[0][0];
    expect(o.firstCapMs).toBeGreaterThan(6000);
    expect(o.budgetMs).toBeGreaterThan(9000);
    expect(o.geminiModels).toEqual(healthModels());
    expect(healthModels()[0]).not.toMatch(/lite/);
  });
  it("says timeout when every provider timed out", async () => {
    const r = await extractChunk(chunk, { generate: failing(["a: timed out", "b: timed out"]) });
    expect(r).toMatchObject({ ok: false, status: 504, code: "timeout" });
  });
  it("says unreadable for an unusable answer or a provider error", async () => {
    expect((await extractChunk(chunk, { generate: failing(["a: unusable answer"]) })).code).toBe("unreadable");
    expect((await extractChunk(chunk, { generate: failing(["a: timed out", "b: 500 oops"]) })).code).toBe("unreadable");
    expect((await extractChunk(chunk, { generate: fakeModel("sorry I can't") })).code).toBe("unreadable");
  });
  it("does not call the model for a bad chunk", async () => {
    const generate = vi.fn();
    expect((await extractChunk(null, { generate })).code).toBe("bad_file");
    expect((await extractChunk({ text: "  " }, { generate })).code).toBe("bad_file");
    expect((await extractChunk({ text: "x".repeat(MAX_TEXT_CHARS + 1) }, { generate })).code).toBe("too_large");
    expect((await extractChunk({ image: { data: "x", mimeType: "text/html" } }, { generate })).status).toBe(415);
    expect((await extractChunk({ image: { data: "x".repeat(MAX_IMAGE_BASE64 + 1), mimeType: "image/png" } }, { generate })).status).toBe(413);
    expect(generate).not.toHaveBeenCalled();
  });
  it("checkChunk accepts text and the allowed image types", () => {
    expect(checkChunk({ text: "a" })).toBeNull();
    for (const t of ["image/jpeg", "image/png", "image/webp"]) expect(checkChunk({ image: { data: "x", mimeType: t } })).toBeNull();
    expect(TEXT_PROMPT("zzz")).toContain("zzz");
  });
});
