import { describe, it, expect, vi, beforeEach } from "vitest";

const state = { status: null, spend: [] };
vi.mock("../netlify/lib/guard.mjs", () => ({ checkOrigin: () => true, verifyFirebaseUser: async () => "user-1", consumeQuota: vi.fn(async () => null) }));
vi.mock("../netlify/lib/ai.mjs", () => ({ hasAI: () => true, generate: vi.fn() }));
vi.mock("../netlify/lib/chatBudget.mjs", () => ({
  chatBudget: vi.fn(async () => state.status),
  addChatSpend: vi.fn(async (who, call) => { state.spend.push({ who, call }); return { ...state.status, remainingPct: 90 }; }),
}));

const { default: handler } = await import("../netlify/functions/chat.mjs");
const { generate } = await import("../netlify/lib/ai.mjs");
const { consumeQuota } = await import("../netlify/lib/guard.mjs");

const status = (over = {}) => ({ spentUsd: 0, budgetUsd: 0.1, remainingUsd: 0.1, remainingPct: 100, exhausted: false, resetsAt: "2026-12-08T00:00:00.000Z", ...over });
const post = (body) => handler(new Request("https://x.test/api/v1/conversations/c1/messages", { method: "POST", body: JSON.stringify(body) }), { ip: "1.2.3.4" });
const LONG = "bench press, 12 sets , then 10, 8 each where i had first 10 kg on each, and added another 2,5";

beforeEach(() => { state.status = status(); state.spend = []; vi.clearAllMocks(); });

describe("chat function: daily budget", () => {
  it("exhausted: free text that needs the model gets 429 daily_budget_exceeded with resetsAt, and the model is not called", async () => {
    state.status = status({ spentUsd: 0.1, remainingUsd: 0, remainingPct: 0, exhausted: true });
    const res = await post({ domain: "body", content: { text: LONG }, history: [] });
    expect(res.status).toBe(429);
    const { error } = await res.json();
    expect(error).toMatchObject({ code: "daily_budget_exceeded", resetsAt: "2026-12-08T00:00:00.000Z", remainingPct: 0 });
    expect(error.message).toMatch(/resets tomorrow/);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(generate).not.toHaveBeenCalled();
  });

  it("exhausted: a short answer the rules can read still works, spends nothing and uses no allowance", async () => {
    state.status = status({ exhausted: true, remainingPct: 0 });
    const res = await post({ domain: "hydration", content: { text: "2 glasses" }, history: [] });
    expect(res.status).toBe(200);
    expect((await res.json()).message.proposal.entries).toEqual([{ ml: 500 }]);
    expect(generate).not.toHaveBeenCalled();
    expect(consumeQuota).not.toHaveBeenCalled();
    expect(state.spend).toEqual([]);
  });

  it("within budget: the model is called once, its token usage is added to the user's spend, and the response says what is left", async () => {
    generate.mockResolvedValue({ value: { values: { exercise: { id: "bench" } } }, text: "{}", usage: { inputTokens: 1800, outputTokens: 90 }, model: "gemini-3.5-flash-lite" });
    const res = await post({ domain: "body", content: { text: LONG }, history: [] });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate.mock.calls[0][0]).toMatchObject({ withMeta: true });
    expect(state.spend).toHaveLength(1);
    expect(state.spend[0]).toMatchObject({ who: { uid: "user-1" }, call: { inputTokens: 1800, outputTokens: 90, model: "gemini-3.5-flash-lite", images: 0 } });
    expect(data.budget).toEqual({ remainingPct: 90, resetsAt: "2026-12-08T00:00:00.000Z" });
    expect(res.headers.get("X-Chat-Budget-Remaining")).toBe("90");
    expect(consumeQuota).toHaveBeenCalledTimes(1);
  });

  it("a failed model call is still billed (the tokens were spent) and answered 502, never an invented answer", async () => {
    generate.mockResolvedValue({ value: null, text: "", usage: { inputTokens: 1800, outputTokens: 0 }, model: null });
    const res = await post({ domain: "body", content: { text: LONG }, history: [] });
    expect(res.status).toBe(502);
    expect(state.spend).toHaveLength(1);
  });

  it("deterministic turns report the budget but never touch the model or the spend", async () => {
    const res = await post({ domain: "hydration", content: { text: "500 ml" }, history: [] });
    expect(res.status).toBe(200);
    expect((await res.json()).budget.remainingPct).toBe(100);
    expect(generate).not.toHaveBeenCalled();
  });
});
