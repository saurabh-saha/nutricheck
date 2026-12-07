// ChatClient: the conversation engine. It owns the message list, talks to an adapter (anything that speaks the
// contract in docs/chat-api.md) and runs app actions through injected handlers. No React, no network, no storage.
//
//   const chat = new ChatClient({ adapter, handlers: { nutrition: { save }, mind: { save }, body: { save }, hydration: { save } } });
//   chat.subscribe((state) => render(state));
//   await chat.start(); await chat.choose("nutrition"); await chat.send({ text: "a piece of pizza" });
//   await chat.confirm(proposalMessageId, { grams: 180 });
import { DOMAINS, LIMITS, ChatError, isDomain, domainLabel, cleanEntry, rescaleNutrition, editStrength, checkUserContent } from "./schema.js";

let counter = 0;
const uid = (p) => `${p}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

const GIVE_UP = /^(yes|yeah|yep|yup|ok|okay|sure|fine|skip|continue|go on|go ahead|whatever|idk|i don'?t know|dont know|not sure|no idea|no|nope|nothing)\b[.! ]*$/i;

/** Two clarify turns that ask the same first question. */
const sameQuestion = (a, b) => b?.type === "clarify" && a.questions?.[0] && b.questions?.[0] && a.questions[0].id === b.questions[0].id && a.questions[0].text === b.questions[0].text;

/** The items of a proposal (older turns only have `entry`). */
export const entriesOf = (proposal) => proposal?.entries || (proposal?.entry ? [proposal.entry] : []);

/** The adapter interface (see docs): createConversation(), sendMessage(req), confirm(req), cancel(req). */
export class ChatClient {
  constructor({ adapter, fallbackAdapter = null, handlers = {}, context = () => ({}) } = {}) {
    if (!adapter) throw new Error("ChatClient needs an adapter");
    this.adapter = adapter;
    this.fallbackAdapter = fallbackAdapter; // used for the rest of the conversation when the daily AI budget is used up (the offline flow engine)
    this.handlers = handlers;
    this.context = context;
    this.listeners = new Set();
    this.state = { conversationId: null, domain: null, messages: [], busy: false, budget: null, offline: false };
    this.flow = null; // { id, state }: where the assistant is in its script. Opaque to the client; the server hands it back each turn.
  }

  // ---- events -----------------------------------------------------------
  getState() { return this.state; }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  #set(patch) { this.state = { ...this.state, ...patch }; this.listeners.forEach((fn) => fn(this.state)); }
  #push(msg) { const m = { id: uid("m"), at: Date.now(), ...msg }; this.#set({ messages: [...this.state.messages, m] }); return m; }
  #patch(id, patch) { this.#set({ messages: this.state.messages.map((m) => (m.id === id ? { ...m, ...patch } : m)) }); }

  // ---- conversation -----------------------------------------------------
  /** Begin (or restart): the assistant greets and offers the four areas as chips. */
  async start() {
    this.flow = null;
    this.#set({ conversationId: null, domain: null, messages: [], busy: false });
    this.#push({ role: "assistant", type: "message", text: "Hi! What would you like to log?", suggestions: DOMAINS.map((d) => ({ label: d.label, domain: d.id })) });
    try { this.#set({ conversationId: (await this.adapter.createConversation()).id }); } catch { /* created lazily on first send */ }
  }

  /** Tap one of the four chips. */
  async choose(domain) {
    if (!isDomain(domain) || this.state.busy) return;
    this.flow = null;
    this.#set({ domain });
    this.#push({ role: "user", type: "message", text: domainLabel(domain) });
    const hint = DOMAINS.find((d) => d.id === domain).hint;
    this.#push({ role: "assistant", type: "message", domain, text: `${hint}. Tell me in a few words what you did.` });
  }

  /** The user writes (and maybe attaches photos). */
  async send({ text = "", attachments = [] } = {}) {
    if (this.state.busy) return;
    const problem = checkUserContent({ text, attachments });
    if (problem) { this.#push({ role: "assistant", type: "error", text: problem }); return; }
    // After the give-up prompt, a plain "yes / ok / don't know" means "skip it"; anything else is tried as an answer to the question that was asked.
    const afterGuard = this.#lastAssistant()?.guard;
    const wire = afterGuard && !attachments.length && GIVE_UP.test(text.trim()) ? "skip" : text.trim();
    this.#push({ role: "user", type: "message", text: text.trim(), ...(wire !== text.trim() ? { wire } : {}), attachments: attachments.map(({ type, mimeType, name, preview }) => ({ type, mimeType, name, preview })) });
    await this.#turn({ text: wire, attachments });
  }

  async #turn(content) {
    this.#set({ busy: true });
    try {
      if (!this.state.conversationId) this.#set({ conversationId: (await this.adapter.createConversation()).id });
      const res = await this.adapter.sendMessage({
        conversationId: this.state.conversationId,
        domain: this.state.domain,
        content,
        history: this.#history(),
        ...(this.flow ? { flow: this.flow } : {}),
        context: { today: new Date().toISOString().slice(0, 10), ...this.context() },
      });
      const turn = res.message;
      if (res.budget) this.#set({ budget: res.budget }); // { remainingPct, resetsAt }: the UI may show it
      if (isDomain(turn.domain)) this.#set({ domain: turn.domain });
      if (turn.flow) this.flow = turn.flow;
      // Loop guard: the same question twice in a row means the answer isn't getting through. Say so and offer another way out.
      if (turn.type === "clarify" && sameQuestion(turn, this.#lastClarify()) && content.text) {
        this.#push({ role: "assistant", type: "message", guard: true, domain: turn.domain, text: "I'm still missing that, and I don't want to keep asking. How would you like to carry on?",
          suggestions: [{ label: "Skip this detail", action: "skip" }, { label: "Start over", action: "restart" }] });
        return;
      }
      this.#push({ role: "assistant", ...turn });
    } catch (err) {
      // Daily AI budget used up: say so, then carry on with the same flow engine offline. The flow state is the same, so nothing is lost.
      if (err instanceof ChatError && err.code === "daily_budget_exceeded" && this.fallbackAdapter && this.adapter !== this.fallbackAdapter) {
        this.adapter = this.fallbackAdapter;
        this.#set({ offline: true, budget: { remainingPct: 0, resetsAt: err.resetsAt } });
        this.#push({ role: "assistant", type: "message", text: `${friendly(err)} I'll keep going without it, so you can still log.` });
        await this.#turn(content);
        return;
      }
      this.#push({ role: "assistant", type: "error", retry: content, text: friendly(err) });
    } finally {
      this.#set({ busy: false });
    }
  }

  #lastClarify() { return [...this.state.messages].reverse().find((m) => m.role === "assistant" && m.type === "clarify"); }
  #lastAssistant() { return [...this.state.messages].reverse().find((m) => m.role === "assistant"); }

  /** "Skip this detail": the assistant carries on with its best guess for what is missing (the contract: a reply of exactly "skip"). */
  skip() { return this.send({ text: "skip" }); }

  /** Retry the request that failed. */
  async retry(messageId) {
    const m = this.state.messages.find((x) => x.id === messageId);
    if (!m?.retry || this.state.busy) return;
    this.#set({ messages: this.state.messages.filter((x) => x.id !== messageId) });
    await this.#turn(m.retry);
  }

  // Past turns the server needs (stateless servers get the whole conversation each time). Photos are dropped from old turns.
  #history() {
    return this.state.messages
      .filter((m) => m.type !== "error" && !m.guard && (m.text || m.proposal))
      .slice(-LIMITS.history - 1, -1)
      .map((m) => ({
        role: m.role, type: m.type, text: m.wire ?? m.text,
        ...(m.questions ? { questions: m.questions } : {}),
        ...(m.proposal ? { proposal: { domain: m.proposal.domain, entries: entriesOf(m.proposal) } } : {}),
        ...(m.attachments?.length ? { attachments: m.attachments.map((a) => ({ type: a.type, mimeType: a.mimeType })) } : {}),
      }));
  }

  // ---- proposals --------------------------------------------------------
  /** Edit one item of a proposal in place (the card). Changing grams rescales calories and macros. `index` picks the item (default the first). */
  edit(messageId, field, value, index = 0) {
    const m = this.state.messages.find((x) => x.id === messageId);
    if (!m?.proposal || m.proposal.status) return;
    const { domain } = m.proposal;
    const entries = entriesOf(m.proposal).map((e, i) => {
      if (i !== index) return e;
      if (domain === "nutrition" && field === "grams") return rescaleNutrition(e, value);
      if (domain === "body" && Array.isArray(e.sets) && ["sets", "reps", "kg"].includes(field)) return editStrength(e, field, value);
      return { ...e, [field]: value };
    });
    this.#patch(messageId, { proposal: { ...m.proposal, entries, entry: entries[0] } });
  }

  /** Edit one set of a strength item in the card: `field` is "reps" or "kg"; `setIndex` may be one past the end to add a set. */
  editSet(messageId, entryIndex, setIndex, field, value) {
    const m = this.state.messages.find((x) => x.id === messageId);
    if (!m?.proposal || m.proposal.status || !["reps", "kg"].includes(field)) return;
    const n = Number(value);
    if (!Number.isFinite(n)) return;
    const entries = entriesOf(m.proposal).map((e, i) => {
      if (i !== entryIndex || !Array.isArray(e.sets)) return e;
      const sets = e.sets.map((x, j) => (j === setIndex ? { ...x, [field]: n } : x));
      if (setIndex === sets.length) sets.push({ reps: e.sets.at(-1)?.reps ?? 10, kg: e.sets.at(-1)?.kg ?? 0, [field]: n });
      return { ...e, sets };
    });
    this.#patch(messageId, { proposal: { ...m.proposal, entries, entry: entries[0] } });
  }

  /** Remove one set of a strength item (the last set cannot be removed). */
  removeSet(messageId, entryIndex, setIndex) {
    const m = this.state.messages.find((x) => x.id === messageId);
    if (!m?.proposal || m.proposal.status) return;
    const entries = entriesOf(m.proposal).map((e, i) => (i === entryIndex && Array.isArray(e.sets) && e.sets.length > 1 ? { ...e, sets: e.sets.filter((_, j) => j !== setIndex) } : e));
    this.#patch(messageId, { proposal: { ...m.proposal, entries, entry: entries[0] } });
  }

  /**
   * The user confirms (with optional last edits to the first item). Every item is validated first, so nothing is saved if one is wrong;
   * then each is saved by the handler in order. If a save fails part-way the ones already saved are removed from the card and the rest stay open.
   */
  async confirm(messageId, edits = {}) {
    const m = this.state.messages.find((x) => x.id === messageId);
    if (!m?.proposal || m.proposal.status === "saved" || m.proposal.saving) return null;
    const { domain } = m.proposal;
    const list = entriesOf(m.proposal);
    const merged = list.map((e, i) => {
      if (i !== 0) return e;
      return domain === "nutrition" && edits.grams != null ? { ...rescaleNutrition(e, edits.grams), ...edits, grams: Math.round(Number(edits.grams)) } : { ...e, ...edits };
    });
    const entries = merged.map((e) => cleanEntry(domain, e));
    if (entries.some((e) => !e)) { this.#push({ role: "assistant", type: "error", text: "Some of those numbers don't look right. Check them and try again." }); return null; }
    const handler = this.handlers[domain];
    if (!handler?.save) { this.#push({ role: "assistant", type: "error", text: `${domainLabel(domain)} isn't set up in this app.` }); return null; }
    this.#patch(messageId, { proposal: { ...m.proposal, entries, entry: entries[0], saving: true } });
    const results = [];
    for (const [i, entry] of entries.entries()) {
      try {
        results.push(await handler.save(entry));
      } catch (err) {
        console.error("Chat save failed:", err);
        const rest = entries.slice(i);
        this.#patch(messageId, { proposal: { ...m.proposal, entries: rest, entry: rest[0], saving: false } });
        this.#push({ role: "assistant", type: "error", text: i ? `I saved ${i} of ${entries.length}, but not the rest. Try again to add the others.` : "I couldn't save that. Nothing was added, so you can try again." });
        return null;
      }
    }
    this.#patch(messageId, { proposal: { ...m.proposal, entries, entry: entries[0], saving: false, status: "saved" } });
    this.adapter.confirm?.({ conversationId: this.state.conversationId, proposalId: messageId, domain, entry: entries[0], entries }).catch(() => {}); // the server only records it
    const text = (entries.length > 1 || !handler.describe) && handler.describeAll?.(entries, results) || entries.map((e, i) => (handler.describe ? handler.describe(e, results[i]) : "Added.")).join(" ");
    this.#push({ role: "assistant", type: "message", domain, text, done: true,
      suggestions: DOMAINS.map((d) => ({ label: d.id === domain ? "Add another" : d.label, domain: d.id })) });
    this.#set({ domain: null });
    this.flow = null;
    return entries.length === 1 ? results[0] ?? entries[0] : results;
  }

  /** "Not this": drop the proposal and keep talking. */
  async cancel(messageId) {
    const m = this.state.messages.find((x) => x.id === messageId);
    if (!m?.proposal || m.proposal.status) return;
    this.#patch(messageId, { proposal: { ...m.proposal, status: "cancelled" } });
    this.adapter.cancel?.({ conversationId: this.state.conversationId, proposalId: messageId }).catch(() => {});
    if (this.flow) this.flow = { ...this.flow, reopen: true }; // the next message is read against what we had, so "set 2 was 12 reps" works
    this.#push({ role: "assistant", type: "message", domain: m.proposal.domain, text: "No problem, I didn't add it. What should I change?" });
  }
}

/** A short, kind message for an adapter error. */
export function friendly(err) {
  if (err instanceof ChatError) {
    if (err.code === "rate_limited") return err.retryAfter ? `You've used the assistant a lot today. Try again in ${Math.ceil(err.retryAfter / 60)} min.` : "You've used the assistant a lot today. Try again later.";
    if (err.code === "daily_budget_exceeded") return "You've used today's AI help. It resets tomorrow.";
    if (err.code === "unauthorized") return "Please sign in again to keep chatting.";
    if (err.code === "payload_too_large") return "That photo is too large. Try a smaller one.";
    if (err.code === "invalid_request") return err.message || "I couldn't read that. Try rephrasing.";
  }
  return "I couldn't reach the assistant. Check your connection and try again.";
}
