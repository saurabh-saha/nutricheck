import { describe, it, expect, vi } from "vitest";
import { estimateCost, budgetStatus, dailyBudgetUsd, PRICES, IMAGE, DEFAULT_DAILY_BUDGET_USD } from "../src/chat/budget.js";
import { ChatClient, ChatError, createMockAdapter, friendly, createHttpAdapter, createHybridParser, createRulesParser, handleMessage, accepts } from "../src/chat/index.js";

describe("budget maths", () => {
  it("defaults to $0.10 and reads CHAT_DAILY_BUDGET_USD when it is a positive number", () => {
    expect(dailyBudgetUsd({})).toBe(DEFAULT_DAILY_BUDGET_USD);
    expect(DEFAULT_DAILY_BUDGET_USD).toBe(0.1);
    expect(dailyBudgetUsd({ CHAT_DAILY_BUDGET_USD: "0.25" })).toBe(0.25);
    for (const bad of ["", "abc", "-1", "0"]) expect(dailyBudgetUsd({ CHAT_DAILY_BUDGET_USD: bad })).toBe(0.1);
  });

  it("costs tokens at the model's per-million prices, output dearer than input", () => {
    const p = PRICES["gemini-3.5-flash-lite"];
    expect(estimateCost({ inputTokens: 1_000_000, outputTokens: 0, model: "gemini-3.5-flash-lite" })).toBeCloseTo(p.input, 8);
    expect(estimateCost({ inputTokens: 0, outputTokens: 1_000_000, model: "gemini-3.5-flash-lite" })).toBeCloseTo(p.output, 8);
    expect(estimateCost({ inputTokens: 2000, outputTokens: 300, model: "gemini-3.5-flash-lite" })).toBeCloseTo((2000 * p.input + 300 * p.output) / 1e6, 8);
  });

  it("an unknown model uses the default prices; a Groq-looking name uses the Groq prices", () => {
    expect(estimateCost({ inputTokens: 1e6, model: "mystery" })).toBeCloseTo(PRICES.default.input, 8);
    expect(estimateCost({ inputTokens: 1e6, model: "openai/gpt-oss-120b" })).toBeCloseTo(PRICES.groq.input, 8);
  });

  it("photos cost more than the same tokens as text", () => {
    const text = estimateCost({ inputTokens: 3000, outputTokens: 100, model: "groq" });
    const photo = estimateCost({ inputTokens: 3000, outputTokens: 100, images: 1, model: "groq" });
    expect(photo).toBeGreaterThan(text);
    const extra = (IMAGE.minTokens * PRICES.groq.input * (IMAGE.priceMultiplier - 1)) / 1e6;
    expect(photo - text).toBeCloseTo(extra, 8);
  });

  it("status: remaining percent, exhausted flag and the next 00:00 UTC", () => {
    const now = new Date("2026-12-07T15:30:00Z");
    expect(budgetStatus(0, 0.1, now)).toMatchObject({ remainingPct: 100, exhausted: false, resetsAt: "2026-12-08T00:00:00.000Z" });
    expect(budgetStatus(0.025, 0.1, now).remainingPct).toBe(75);
    expect(budgetStatus(0.1, 0.1, now)).toMatchObject({ remainingPct: 0, exhausted: true });
    expect(budgetStatus(0.5, 0.1, now)).toMatchObject({ remainingPct: 0, exhausted: true, remainingUsd: 0 });
    expect(budgetStatus(-3, 0.1, now).remainingPct).toBe(100);
  });

  it("a typical turn costs a fraction of a cent, so $0.10 buys hundreds of model turns", () => {
    const turn = estimateCost({ inputTokens: 1500, outputTokens: 120, model: "gemini-3.5-flash-lite" });
    expect(turn).toBeLessThan(0.001);
    expect(Math.floor(0.1 / turn)).toBeGreaterThan(100);
  });
});

describe("exhausted budget: friendly message, then the offline flow engine carries on", () => {
  const exhausted = () => ({
    name: "exhausted",
    createConversation: async () => ({ id: "x" }),
    sendMessage: vi.fn(async () => { throw new ChatError("daily_budget_exceeded", "limit", { status: 429, resetsAt: "2026-12-08T00:00:00.000Z", remainingPct: 0 }); }),
  });

  it("friendly() says what happened", () => {
    expect(friendly(new ChatError("daily_budget_exceeded", "x"))).toBe("You've used today's AI help. It resets tomorrow.");
  });

  it("the client tells the person, switches to the offline adapter and answers the same message", async () => {
    const primary = exhausted();
    const chat = new ChatClient({ adapter: primary, fallbackAdapter: createMockAdapter({ delay: 0 }), handlers: {} });
    await chat.start(); await chat.choose("hydration");
    await chat.send({ text: "2 glasses of water" });
    const msgs = chat.getState().messages;
    expect(msgs.some((m) => m.type === "message" && /used today's AI help.*without it/i.test(m.text))).toBe(true);
    expect(msgs.at(-1).proposal.entries).toEqual([{ ml: 500 }]);
    expect(chat.getState()).toMatchObject({ offline: true, busy: false, budget: { remainingPct: 0, resetsAt: "2026-12-08T00:00:00.000Z" } });
    // the rest of the conversation stays offline: the exhausted server is not asked again
    await chat.choose("hydration");
    await chat.send({ text: "1 litre" });
    expect(primary.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("a flow already in progress continues offline with nothing lost", async () => {
    const real = createMockAdapter({ delay: 0 });
    let calls = 0;
    const flaky = { ...real, sendMessage: async (req) => { if (++calls > 2) throw new ChatError("daily_budget_exceeded", "x", { status: 429 }); return real.sendMessage(req); } };
    const chat = new ChatClient({ adapter: flaky, fallbackAdapter: real, handlers: {} });
    await chat.start(); await chat.choose("body");
    await chat.send({ text: "bench press barbell 2 sets of 10 with 10 kg each side" });
    await chat.send({ text: "20" });
    await chat.send({ text: "Looks right" }); // third call: budget gone, answered offline
    expect(chat.getState().messages.at(-1).questions[0].text).toMatch(/another exercise/i);
  });

  it("without a fallback the error is shown as a message, not retried forever", async () => {
    const chat = new ChatClient({ adapter: exhausted(), handlers: {} });
    await chat.start(); await chat.choose("mind");
    await chat.send({ text: "meditated for 10 minutes" });
    expect(chat.getState().messages.at(-1)).toMatchObject({ type: "error", text: "You've used today's AI help. It resets tomorrow." });
  });

  it("the http adapter carries resetsAt and the budget percentage", async () => {
    const fetchImpl = async () => ({ ok: false, status: 429, headers: new Headers(), json: async () => ({ error: { code: "daily_budget_exceeded", message: "m", resetsAt: "2026-12-08T00:00:00.000Z", remainingPct: 0 } }) });
    const a = createHttpAdapter({ fetchImpl });
    await expect(a.sendMessage({ conversationId: "c", domain: "mind", content: { text: "hi" }, history: [], context: {} })).rejects.toMatchObject({ code: "daily_budget_exceeded", resetsAt: "2026-12-08T00:00:00.000Z", remainingPct: 0 });
    const ok = createHttpAdapter({ fetchImpl: async () => ({ ok: true, status: 200, headers: new Headers(), json: async () => ({ message: { type: "message", text: "hi", domain: "mind" }, budget: { remainingPct: 80, resetsAt: "x" } }) }) });
    expect((await ok.sendMessage({ conversationId: "c", domain: "mind", content: { text: "hi" }, history: [], context: {} })).budget.remainingPct).toBe(80);
  });
});

describe("deterministic first: the model is called only for free text the rules could not read", () => {
  // a stand-in model that reads like the rules but counts how often it is asked
  const countingModel = () => { const stats = { calls: 0 }; const rules = createRulesParser(); return { stats, parse: async (req) => { stats.calls++; return rules.parse(req); } }; };
  const run = async (lines, domain = "body") => {
    const llm = countingModel();
    const hybrid = createHybridParser({ rules: createRulesParser(), llm });
    let flow = null;
    for (const text of lines) { const t = await handleMessage({ domain, content: { text }, flow, context: {} }, { parser: hybrid }); flow = t.flow || flow; }
    return { ...hybrid.stats, llmCalls: llm.stats.calls };
  };

  it("chips, plain numbers, skip and 'same as last set' never reach the model", async () => {
    const s = await run(["pull-ups", "3", "10", "same as last set", "Same as last set", "Looks right", "That's all"]);
    // only the first message ("pull-ups") is short enough to be read by the rules too
    expect(s.model).toBe(0);
    expect(s.deterministic).toBe(7);
  });

  it("a long free-text sentence goes to the model even when the rules could read part of it", async () => {
    const s = await run(["bench press, 12 sets , then 10, 8 each where i had first 10 kg on each, and added another 2,5"]);
    expect(s).toMatchObject({ model: 1, deterministic: 0, llmCalls: 1 });
  });

  it("short but unreadable text goes to the model; a photo always does", async () => {
    expect((await run(["pull-ups", "hmm no idea what"])).model).toBe(1);
    const llm = countingModel();
    const hybrid = createHybridParser({ rules: createRulesParser(), llm });
    await handleMessage({ domain: "nutrition", content: { text: "banana", attachments: [{ type: "image", mimeType: "image/png", data: "x" }] }, context: {} }, { parser: hybrid });
    expect(llm.stats.calls).toBe(1);
  });

  it("a whole scripted workout: count model calls against deterministic turns", async () => {
    const s = await run(["bench press barbell 2 sets", "20", "10 @ 15", "8 @ 15", "Looks right", "That's all"]);
    // the opening sentence is five words, so the model reads it; every answer after that is a chip, a number or a short answer
    expect(s).toMatchObject({ model: 1, llmCalls: 1, deterministic: 5 });
  });

  it("accepts() only takes short answers that fill what was asked", () => {
    const req = { text: "20", fields: [{ slot: "barKg", answering: true }] };
    expect(accepts(req, { values: { barKg: 20 } })).toBe(true);
    expect(accepts(req, { values: {} })).toBe(false);
    expect(accepts({ ...req, text: "one two three four five" }, { values: { barKg: 20 } })).toBe(false);
    expect(accepts({ ...req, attachments: [{}] }, { values: { barKg: 20 } })).toBe(false);
    expect(accepts(req, { values: {}, skip: true })).toBe(true);
  });
});
