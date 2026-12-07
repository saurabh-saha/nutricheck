import { describe, it, expect, vi } from "vitest";
import { compactPrompt, launchFor, copyText, readClipboardText, MAX_URL_CHARS, ASSISTANTS } from "../../src/utils/health/launch.js";
import { buildPrompt, SCHEMA } from "../../src/utils/health/paste.js";
import { CATALOGUE } from "../../src/utils/health/markers.js";

describe("launchFor", () => {
  it("opens ChatGPT with the compact prompt URL-encoded in ?q=", () => {
    const l = launchFor("chatgpt");
    expect(l.url.startsWith("https://chatgpt.com/?q=")).toBe(true);
    expect(l.prefilled).toBe(true);
    expect(decodeURIComponent(l.url.split("?q=")[1])).toBe(compactPrompt());
    expect(l.url).not.toMatch(/[ {}"]/); // properly encoded: no raw spaces, braces or quotes
  });
  it("keeps the link under the length limit and the clipboard gets the FULL prompt with the marker names", () => {
    for (const k of ["chatgpt", "claude"]) expect(launchFor(k).url.length).toBeLessThanOrEqual(MAX_URL_CHARS);
    const l = launchFor("chatgpt");
    expect(l.clipboardText).toBe(buildPrompt());
    for (const c of CATALOGUE.slice(0, 5)) expect(l.clipboardText).toContain(c.name);
    expect(compactPrompt()).toContain(SCHEMA);
    expect(compactPrompt().length).toBeLessThan(l.clipboardText.length);
  });
  it("opens Claude with ?q= and Gemini without a prefill", () => {
    expect(launchFor("claude").url.startsWith("https://claude.ai/new?q=")).toBe(true);
    const g = launchFor("gemini");
    expect(g.url).toBe("https://gemini.google.com/app");
    expect(g.prefilled).toBe(false);
    expect(g.clipboardText).toBe(buildPrompt());
  });
  it("falls back to the plain site when the link would be too long", () => {
    const l = launchFor("chatgpt", { compact: "word ".repeat(1000) });
    expect(l.url).toBe("https://chatgpt.com/");
    expect(l.prefilled).toBe(false);
    expect(l.clipboardText).toBe(buildPrompt());
  });
  it("an unknown assistant is ChatGPT, and every assistant has a label", () => {
    expect(launchFor("nope").label).toBe("ChatGPT");
    for (const a of Object.values(ASSISTANTS)) expect(a.label).toBeTruthy();
  });
  it("puts nothing personal in the URL: only the fixed prompt, whatever the person has entered", () => {
    const l = launchFor("chatgpt");
    const decoded = decodeURIComponent(l.url);
    expect(decoded).not.toMatch(/@|\d{6,}/); // no email, no long numbers
    expect(l.url).toBe(launchFor("chatgpt").url); // the same every time: it takes no input about the person
  });
});

describe("copyText", () => {
  it("uses the clipboard when it works", async () => {
    const clipboard = { writeText: vi.fn(async () => {}) };
    expect(await copyText("hi", { clipboard })).toEqual({ ok: true, method: "clipboard" });
    expect(clipboard.writeText).toHaveBeenCalledWith("hi");
  });
  it("falls back to a hidden textarea when the clipboard is missing or refuses", async () => {
    const made = [];
    const doc = { body: { appendChild: (e) => made.push(e) }, execCommand: vi.fn(() => true), createElement: () => ({ style: {}, setAttribute() {}, select() {}, remove() {}, set value(v) { this.v = v; }, get value() { return this.v; } }) };
    expect(await copyText("hi", { clipboard: undefined, doc })).toEqual({ ok: true, method: "fallback" });
    expect(doc.execCommand).toHaveBeenCalledWith("copy");
    expect(made[0].value).toBe("hi");
    const refusing = { writeText: async () => { throw new Error("denied"); } };
    expect((await copyText("hi", { clipboard: refusing, doc })).method).toBe("fallback");
  });
  it("says it failed when nothing works", async () => {
    expect(await copyText("hi", { clipboard: undefined, doc: undefined })).toEqual({ ok: false, method: null });
    const doc = { body: { appendChild() {} }, execCommand: () => false, createElement: () => ({ style: {}, setAttribute() {}, select() {}, remove() {} }) };
    expect((await copyText("hi", { clipboard: undefined, doc })).ok).toBe(false);
  });
});

describe("readClipboardText", () => {
  it("returns the text", async () => {
    expect(await readClipboardText({ clipboard: { readText: async () => "answer" } })).toEqual({ ok: true, text: "answer" });
  });
  it("explains an empty clipboard, a blocked read and an unsupported browser", async () => {
    expect((await readClipboardText({ clipboard: { readText: async () => "  " } })).reason).toMatch(/empty/);
    expect((await readClipboardText({ clipboard: { readText: async () => { throw new Error("no"); } } })).reason).toMatch(/blocked/);
    expect((await readClipboardText({ clipboard: undefined })).reason).toMatch(/Paste/);
  });
});
