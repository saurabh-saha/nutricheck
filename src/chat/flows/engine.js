// The flow runner. A flow is plain data (see docs/chat-api.md, "Flows"): ordered steps made of fields.
// The engine decides what to ask next; a parser (a model on the server, rules offline) only reads the person's words
// into the slots of the current question. The parser never chooses the order of steps and never invents a value:
// everything it returns is checked here against the field's type before it is stored.
//
//   const { turn, state } = await runFlow({ flow, state, text, attachments, parser, context });
//
// State is JSON and travels with each message, so a server can stay stateless.
import { tidy } from "../schema.js";

const dyn = (v, ...a) => (typeof v === "function" ? v(...a) : v);
const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

export const newState = (flowId) => ({ v: 1, id: flowId, data: {}, tries: {}, notes: [], pending: {} });

/** A state from the wire, or a fresh one when it is missing or belongs to another flow. */
export function normalizeState(raw, flow) {
  if (!isObj(raw) || raw.id !== flow.id || !isObj(raw.data)) return newState(flow.id);
  return {
    v: 1, id: flow.id, data: clone(raw.data), tries: isObj(raw.tries) ? clone(raw.tries) : {},
    notes: (Array.isArray(raw.notes) ? raw.notes : []).map((n) => tidy(n, 160)).filter(Boolean).slice(0, 10),
    pending: isObj(raw.pending) ? clone(raw.pending) : {}, ...(raw.done ? { done: true } : {}),
  };
}

const MORE_STEP = (loop) => ({ id: `${loop.key}-more`, fields: [loop.more] });

/**
 * The next thing to ask: { step, scope, path, fields, all? } | null when the flow is complete.
 * Fields with `derive` fill themselves; `silent` fields are never asked, only filled from what the person volunteers.
 */
function walk(steps, scope, root, path, silent) {
  for (const step of steps) {
    if (step.when && !step.when(scope, root)) continue;
    if (step.loop) {
      const l = step.loop;
      const arr = (scope[l.key] ||= []);
      if (l.over) {
        for (let i = 0; i < arr.length; i++) { arr[i]._i = i; const r = walk(step.steps, arr[i], root, `${path}${l.key}.${i}.`, silent); if (r) return r; }
      } else if (l.count) {
        const n = l.count(scope, root);
        if (n == null) continue;
        while (arr.length < n) arr.push({});
        arr.length = n;
        for (let i = 0; i < n; i++) { arr[i]._i = i; const r = walk(step.steps, arr[i], root, `${path}${l.key}.${i}.`, silent); if (r) return r; }
      } else {
        if (!arr.length) arr.push({});
        for (let i = 0; i < arr.length; i++) {
          const r = walk(step.steps, arr[i], root, `${path}${l.key}.${i}.`, silent);
          if (r) return r;
          if (arr[i].more === undefined) return { step: MORE_STEP(l), scope: arr[i], path: `${path}${l.key}.${i}.`, fields: [l.more], loopMore: true };
          if (arr[i].more === true && i === arr.length - 1) arr.push({});
          if (arr[i].more === false) break;
        }
      }
      continue;
    }
    if (step.confirm) {
      if (scope[step.id] === undefined) return { step, scope, path, fields: [{ slot: step.id, type: "yesno", ask: step.confirm.ask, chips: step.confirm.chips, help: step.confirm.help }], confirm: step.confirm };
      continue;
    }
    const fields = dyn(step.fields, scope, root) || [];
    for (const f of fields) if (f.derive && scope[f.slot] === undefined) { const v = f.derive(scope, root); if (v !== undefined) scope[f.slot] = v; }
    for (const f of fields) if (f.silent) silent.push({ f, scope, path });
    const missing = fields.filter((f) => !f.silent && scope[f.slot] === undefined);
    if (missing.length) return { step, scope, path, fields: missing, all: fields };
  }
  return null;
}

/** Every field the flow could read from one message (for the parser): the ones asked now first, then the rest. */
export function collectFields(flow, need, rootData = {}) {
  const out = new Map();
  const add = (f, answering) => { if (!out.has(f.slot) || answering) out.set(f.slot, { ...f, answering: Boolean(answering) }); };
  const go = (steps, scope) => {
    for (const s of steps) {
      if (s.loop) {
        // A list the flow built (the items of a meal): offer every item's fields, so one answer can settle several items.
        if (s.loop.over && Array.isArray(scope[s.loop.key])) scope[s.loop.key].forEach((item) => go(s.steps, item));
        else go(s.steps, need?.scope || scope);
      } else if (s.confirm) add({ slot: s.id, type: "yesno", hint: "yes when they say it is right; leave out otherwise" });
      else { let fs = []; try { fs = dyn(s.fields, scope, rootData) || []; } catch { /* a field list that needs more state is not offered yet */ } fs.forEach((f) => add(f)); }
    }
  };
  go(flow.steps, rootData);
  // With several questions in one (reps and weight), a bare number answers the first one only.
  if (need) need.fields.forEach((f, i) => add(f, i === 0));
  return [...out.values()];
}

/** The scopes from the root down to the one a path like "exercises.0.sets.1." points into. */
function scopesAlong(root, path) {
  const out = [root];
  let cur = root;
  for (const part of String(path || "").split(".").filter(Boolean)) { cur = cur?.[part]; if (cur && typeof cur === "object") out.push(cur); else break; }
  return out;
}

const keyOf = (need) => `${need.path}${need.fields.map((f) => f.slot).join("+")}`;

/** Coerce a parsed value to the field's type. Returns undefined when it is not acceptable. */
export function coerceValue(f, raw, scope, root) {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (f.coerce) return f.coerce(raw, scope, root);
  switch (f.type) {
    case "number": {
      const n = typeof raw === "number" ? raw : Number(String(raw).replace(",", "."));
      if (!Number.isFinite(n) || (f.min != null && n < f.min) || (f.max != null && n > f.max)) return undefined;
      return f.integer ? Math.round(n) : Math.round(n * 100) / 100;
    }
    case "enum": {
      const s = String(raw).toLowerCase().trim();
      return (dyn(f.values, scope, root) || []).find((o) => String(o).toLowerCase() === s);
    }
    case "yesno": return typeof raw === "boolean" ? raw : /^(yes|true)$/i.test(raw) ? true : /^(no|false)$/i.test(raw) ? false : undefined;
    case "text": { const t = tidy(raw, f.max || 80); return t.length >= (f.min || 1) ? t : undefined; }
    default: return undefined;
  }
}

function chipsOf(f, scope, root) { return (dyn(f.chips, scope, root) || []).map(String); }

function askTurn(flow, state, need, { lead = "", help = false } = {}) {
  const root = state.data, f0 = need.fields[0];
  const tries = state.tries[keyOf(need)] || 0;
  const multi = need.fields.length > 1 && need.step.askAll;
  let q = multi ? dyn(need.step.askAll, need.scope, root) : dyn(f0.ask, need.scope, root);
  if (tries > 0 && f0.help) q = (tries > 1 ? "Let's try once more. " : "") + dyn(f0.help, need.scope, root);
  const chips = multi && need.step.chips ? chipsOf(need.step, need.scope, root) : chipsOf(f0, need.scope, root);
  const optional = need.fields.every((f) => f.optional);
  const shown = need.confirm ? need.confirm.show(need.scope, root) : null;
  const image = need.fields.map((f) => f.image).find(Boolean);
  const text = lead && lead !== q ? lead : shown?.text || q;
  return {
    type: "clarify", domain: flow.domain, text: shown && lead ? `${lead} ${shown.text}` : text,
    questions: [{ id: keyOf(need), text: q, ...(chips.length ? { options: chips } : {}), ...(optional ? { optional: true } : {}) }],
    suggestions: chips,
    requestImage: image ? { reason: dyn(image, need.scope, root), optional: true } : null,
    ...(shown?.table ? { table: shown.table } : {}),
    ...(help ? { help: true } : {}),
  };
}

/** Run one message through a flow. `parser.parse(req)` returns { values, skip, yes, no, change, edits, side }. */
export async function runFlow({ flow, state: rawState, text = "", attachments = [], parser, context = {}, reopen = false }) {
  let state = normalizeState(rawState, flow);
  // A finished flow that gets another message (a cancelled proposal, or "change set 2") is opened again at its read-back; flows without one start over.
  if (reopen || state.done) { if (flow.reopen) { flow.reopen(state.data); delete state.done; } else state = newState(flow.id); }
  const silent = [];
  state.data._text = String(text || "").slice(0, 2000);
  if (attachments?.length) state.data._photo = true;
  let need = walk(flow.steps, state.data, state.data, "", silent);
  const first = need;
  const notes = [];
  const fingerprint = () => JSON.stringify(state.data, (k, v) => (k === "_text" || k === "_photo" ? undefined : v));
  const before = fingerprint();
  const opening = Object.keys(state.data).filter((k) => k !== "_text" && k !== "_photo").length === 0 && !Object.keys(state.tries).length;
  if (!need) return finish(flow, state, { context, text, attachments, parser });

  const fields = collectFields(flow, need, state.data);
  const parsed = (await parser.parse({ domain: flow.domain, flowId: flow.id, fields, text, attachments, data: state.data, context, question: first.fields.map((f) => f.slot) })) || {};
  const values = { ...state.pending, ...(isObj(parsed.values) ? parsed.values : {}) };
  state.pending = {};
  const used = new Set();
  const acks = [];
  let progressed = false, refusedSkip = false;
  const flags = { yes: Boolean(parsed.yes), no: Boolean(parsed.no), skip: Boolean(parsed.skip), change: Boolean(parsed.change), edits: Array.isArray(parsed.edits) ? parsed.edits : [] };

  for (let guard = 0; guard < 60 && need; guard++) {
    silent.length = 0;
    need = walk(flow.steps, state.data, state.data, "", silent);
    if (!need) break;
    let moved = false;
    // Things the person volunteered that are not asked directly (a whole table of sets).
    for (const { f, scope, path } of silent) {
      if (f.slot in values && !used.has(path + f.slot)) { used.add(path + f.slot); const a = f.apply?.(values[f.slot], scope, state.data); if (a !== undefined) { moved = true; if (a) acks.push(a); } }
    }
    if (moved) { progressed = true; continue; }
    if (need.confirm) {
      if (flags.yes && !used.has("yes")) { used.add("yes"); need.scope[need.step.id] = true; progressed = true; continue; }
      if (flags.edits.length && !used.has("edits")) {
        used.add("edits");
        const a = flow.applyEdits?.(need.scope, flags.edits, state.data);
        if (a) { acks.push(a); progressed = true; }
      }
      break;
    }
    for (const f of need.fields) {
      let raw = values[f.slot];
      if (f.type === "yesno" && raw === undefined) raw = flags.yes && !used.has("yes") ? true : flags.no && !used.has("no") ? false : f.yesIf?.some((k) => k in values && !used.has(k)) ? true : undefined;
      if (used.has(f.slot) || raw === undefined) continue;
      const v = coerceValue(f, raw, need.scope, state.data);
      used.add(f.slot);
      if (v === undefined) continue;
      need.scope[f.slot] = v; moved = true;
      const a = f.ack?.(v, need.scope, state.data);
      if (a) acks.push(a);
    }
    if (!moved && flags.skip && !used.has("skip")) {
      used.add("skip");
      const assumable = need.fields.filter((f) => f.optional);
      for (const f of assumable) { need.scope[f.slot] = dyn(f.assume, need.scope, state.data) ?? null; if (f.assumeNote) notes.push(dyn(f.assumeNote, need.scope, state.data)); moved = true; }
      if (!assumable.length) refusedSkip = true;
    }
    if (!moved) break;
    progressed = true;
  }

  for (const k of [...used]) used.add(k.replace(/^.*\./, "")); // a table applied somewhere is consumed everywhere
  // What was read but not asked yet is kept for when the flow gets there.
  // Anything volunteered for a slot that is still empty is kept for when the flow reaches it (not answers to yes/no questions, not slots
  // that repeat per set or per exercise, and not a slot that already has a value somewhere on the path: that would leak into the next exercise).
  const chain = need ? scopesAlong(state.data, need.path) : [state.data];
  const keep = Object.fromEntries(Object.entries(values).filter(([k]) => !used.has(k) && fields.some((f) => f.slot === k && f.keep !== false && f.type !== "yesno") && !chain.some((sc) => sc[k] !== undefined)));
  state.pending = keep;
  state.notes = [...state.notes, ...notes].slice(-10);

  if (!need) { const done = await finish(flow, state, { context, text, attachments, parser, acks }); return done; }

  const key = keyOf(need);
  const side = typeof parsed.side === "string" ? tidy(parsed.side, 300) : "";
  const changed = progressed || fingerprint() !== before; // e.g. a body part was recognised and a pick list opened
  let help = false;
  if (!changed && !side && !opening) {
    if (need.confirm && (flags.change || flags.no)) { /* "Change something": say how, without counting it as a failed answer */ help = true; }
    else {
      state.tries[key] = (state.tries[key] || 0) + 1;
      const optional = need.fields.every((f) => f.optional);
      if (state.tries[key] >= 3 && optional) {
        for (const f of need.fields) need.scope[f.slot] = dyn(f.assume, need.scope, state.data) ?? null;
        notes.push(...need.fields.map((f) => dyn(f.assumeNote, need.scope, state.data)).filter(Boolean));
        state.notes = [...state.notes, ...notes].slice(-10);
        return runFlow({ flow, state, text: "", parser: { parse: async () => ({}) }, context });
      }
      if (state.tries[key] >= 3 && need.confirm) { need.scope[need.step.id] = true; return finish(flow, state, { context, text, attachments, parser, acks: ["I couldn't read that change, so you can adjust it on the card."] }); }
      if (state.tries[key] >= 3) {
        return { state, turn: { type: "message", domain: flow.domain, text: refusedSkip ? "I do need that one to log it." : "I can't read that one. Want to start again?", suggestions: [{ label: "Start over", action: "restart" }], flow: { id: flow.id, state } } };
      }
    }
  } else if (changed) { delete state.tries[key]; }
  const lead = [side, ...acks, ...notes].filter(Boolean).join(" ");
  const turn = askTurn(flow, state, need, { lead, help });
  turn.flow = { id: flow.id, state };
  return { turn, state };
}

async function finish(flow, state, { context, text, attachments, parser, acks = [] }) {
  const out = await flow.finish(state.data, { context, notes: state.notes, text, attachments, parser });
  state.done = true;
  const lead = [...acks, out.text].filter(Boolean).join(" ");
  return {
    state,
    turn: { type: "proposal", domain: flow.domain, text: lead, proposal: { domain: flow.domain, entries: out.entries, confidence: out.confidence || "medium", ...(out.note ? { note: out.note } : {}) }, ...(out.table ? { table: out.table } : {}), flow: { id: flow.id, state } },
  };
}
