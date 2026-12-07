import { describe, it, expect, vi } from "vitest";
import { extractReport, checkFile, MAX_FILE_BASE64, PROMPT } from "../../netlify/lib/healthExtract.mjs";

const file = { data: "QUJD", mimeType: "application/pdf" };

// A scripted fake model with the same shape as generate() in netlify/lib/ai.mjs: it hands its text to `parse`.
const fakeModel = (text) => vi.fn(async ({ parse }) => parse(text));

describe("extractReport with a scripted model", () => {
  it("returns cleaned markers from the model's JSON", async () => {
    const generate = fakeModel(JSON.stringify({ reportDate: "2026-02-02", lab: "Fake Lab", markers: [{ name: "Ferritin", value: 9, unit: "ng/mL", low: 30, high: 400 }] }));
    const r = await extractReport(file, { generate });
    expect(r.ok).toBe(true);
    expect(r.report.markers[0]).toMatchObject({ key: "ferritin", flag: "low" });
    expect(generate).toHaveBeenCalledOnce();
  });
  it("sends the file and a prompt that tells the model to leave patient details out", async () => {
    const generate = fakeModel('{"markers":[{"name":"Iron","value":1}]}');
    await extractReport(file, { generate });
    const { parts } = generate.mock.calls[0][0];
    expect(parts[1].inlineData).toEqual({ data: "QUJD", mimeType: "application/pdf" });
    expect(PROMPT).toMatch(/NEVER include the patient/);
  });
  it("is a clear failure when the model answers with nothing usable", async () => {
    const r = await extractReport(file, { generate: fakeModel("sorry, I can't") });
    expect(r).toMatchObject({ ok: false, status: 502 });
    expect(r.error).toMatch(/by hand/);
  });
  it("is a clear failure when every provider failed", async () => {
    const r = await extractReport(file, { generate: async () => null });
    expect(r.ok).toBe(false);
  });
  it("does not call the model for a bad file", async () => {
    const generate = vi.fn();
    expect((await extractReport({ data: "x", mimeType: "text/html" }, { generate })).status).toBe(415);
    expect((await extractReport(null, { generate })).status).toBe(400);
    expect((await extractReport({ data: "x".repeat(MAX_FILE_BASE64 + 1), mimeType: "image/png" }, { generate })).status).toBe(413);
    expect(generate).not.toHaveBeenCalled();
  });
  it("checkFile accepts the allowed types", () => {
    for (const t of ["application/pdf", "image/jpeg", "image/png", "image/webp"]) expect(checkFile({ data: "x", mimeType: t })).toBeNull();
  });
});
