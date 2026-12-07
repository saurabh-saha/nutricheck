// The NutriCheck chat contract (see docs/chat-api.md). Pure: no browser, storage or Firebase imports,
// so the app, the mock adapter, the HTTP adapter and the Netlify function all agree on one shape.

export const API_VERSION = "v1";

/** The four areas the assistant works in. `id` is the wire value. */
export const DOMAINS = [
  { id: "nutrition", label: "Nutrition", hint: "Log a meal or snack" },
  { id: "mind", label: "Mind", hint: "Log meditation" },
  { id: "body", label: "Body", hint: "Log a workout" },
  { id: "hydration", label: "Hydration", hint: "Log water" },
];
export const DOMAIN_IDS = DOMAINS.map((d) => d.id);
export const isDomain = (v) => DOMAIN_IDS.includes(v);
export const domainLabel = (id) => DOMAINS.find((d) => d.id === id)?.label ?? id;

/** What an assistant turn can be. */
export const TURN_TYPES = ["message", "clarify", "proposal"];

export const ERROR_CODES = ["invalid_request", "unauthorized", "rate_limited", "payload_too_large", "daily_budget_exceeded", "unavailable", "internal"];

export const LIMITS = {
  text: 2000,
  images: 3,
  imageBase64: 1_500_000,
  imageTypes: ["image/jpeg", "image/png", "image/webp"],
  questions: 3,
  options: 8,
  history: 24,
  flowState: 12000, // bytes of flow state a turn may carry
  entries: 8, // items in one proposal ("hummus on sourdough and 2 eggs" is three)
};

/** Error with a contract code, thrown by adapters and handled by the client. */
export class ChatError extends Error {
  constructor(code, message, { status, retryAfter, resetsAt, remainingPct } = {}) {
    super(message || code);
    this.name = "ChatError";
    this.code = ERROR_CODES.includes(code) ? code : "internal";
    this.status = status;
    this.retryAfter = retryAfter;
    this.resetsAt = resetsAt;
    this.remainingPct = remainingPct;
  }
}

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
// Too small is refused (a 0-minute session is not an entry); too large is capped.
const clamp = (v, lo, hi) => { const n = num(v); return n === null || n < lo ? null : Math.min(hi, n); };
const round1 = (n) => Math.round(n * 10) / 10;
export const tidy = (v, max = 120) => String(v ?? "").replace(/["`\\<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

export const INTENSITIES = ["light", "moderate", "hard"];
export const MEALS = ["breakfast", "lunch", "snack", "dinner"];

/**
 * Per-domain structured entries, with the fields the user may edit before confirming.
 * `clean(raw)` returns a safe entry or null when it can't be made safe.
 */
export const ENTRIES = {
  nutrition: {
    editable: ["name", "grams", "calories", "protein", "carbs", "fat"],
    clean(raw) {
      const name = tidy(raw?.name, 80);
      const grams = clamp(raw?.grams, 1, 5000);
      const calories = clamp(raw?.calories, 0, 5000);
      if (name.length < 2 || grams === null || calories === null) return null;
      const macro = (v) => round1(clamp(v, 0, 1000) ?? 0);
      return {
        name,
        grams: Math.round(grams),
        calories: Math.round(calories),
        protein: macro(raw.protein), carbs: macro(raw.carbs), fat: macro(raw.fat),
        ...(num(raw.fiber) !== null ? { fiber: macro(raw.fiber) } : {}),
        ...(MEALS.includes(raw.meal) ? { meal: raw.meal } : {}),
      };
    },
  },
  mind: {
    editable: ["minutes"],
    clean(raw) {
      const minutes = clamp(raw?.minutes, 1, 600);
      return minutes === null ? null : { minutes: Math.round(minutes), kind: tidy(raw?.kind, 30) || "meditation" };
    },
  },
  body: {
    editable: ["name", "minutes", "intensity"],
    // Timed work ({ minutes }) or strength work ({ sets: [{ reps, kg }] }). Strength never needs a duration; `minutes` is optional there.
    clean(raw) {
      const name = tidy(raw?.name, 60);
      if (name.length < 2) return null;
      const calories = clamp(raw.calories, 0, 5000);
      const common = { name, ...(calories !== null ? { calories: Math.round(calories) } : {}) };
      if (Array.isArray(raw.sets) && raw.sets.length) {
        if (raw.sets.length > 20) return null;
        const sets = raw.sets.map((x) => ({ reps: clamp(x?.reps, 1, 200), kg: clamp(x?.kg ?? 0, 0, 500) }));
        if (sets.some((x) => x.reps === null || x.kg === null)) return null;
        const minutes = clamp(raw.minutes, 1, 600);
        return { ...common, sets: sets.map((x) => ({ reps: Math.round(x.reps), kg: Math.round(x.kg * 10) / 10 })), ...(tidy(raw.exerciseId, 40) ? { exerciseId: tidy(raw.exerciseId, 40) } : {}), ...(minutes !== null ? { minutes: Math.round(minutes) } : {}) };
      }
      const minutes = clamp(raw.minutes, 1, 600);
      if (minutes === null) return null;
      return { ...common, minutes: Math.round(minutes), intensity: INTENSITIES.includes(raw.intensity) ? raw.intensity : "moderate" };
    },
  },
  hydration: {
    editable: ["ml"],
    clean(raw) {
      const ml = clamp(raw?.ml, 50, 5000);
      return ml === null ? null : { ml: Math.round(ml) };
    },
  },
};

/** A valid entry for the domain, or null. */
export const cleanEntry = (domain, raw) => (isDomain(domain) && raw && typeof raw === "object" ? ENTRIES[domain].clean(raw) : null);

/** Scale a nutrition entry to a new weight (calories and macros follow, like the add-food flow). */
export function rescaleNutrition(entry, grams) {
  const g = clamp(grams, 1, 5000);
  if (!g || !(entry?.grams > 0)) return entry;
  const k = g / entry.grams;
  const out = { ...entry, grams: Math.round(g), calories: Math.round(entry.calories * k) };
  for (const f of ["protein", "carbs", "fat", "fiber"]) if (typeof entry[f] === "number") out[f] = round1(entry[f] * k);
  return out;
}

/** Edit a strength entry as "N sets of the same reps and weight": `sets` resizes, `reps` and `kg` apply to every set. */
export function editStrength(entry, field, value) {
  const sets = Array.isArray(entry?.sets) && entry.sets.length ? entry.sets : [{ reps: 1, kg: 0 }];
  const n = num(value);
  if (n === null) return entry;
  if (field === "sets") { const count = Math.max(1, Math.min(20, Math.round(n))); return { ...entry, sets: Array.from({ length: count }, (_, i) => sets[i] || sets[sets.length - 1]) }; }
  if (field === "reps" || field === "kg") return { ...entry, sets: sets.map((x) => ({ ...x, [field]: n })) };
  return entry;
}

/** Plate maths in plain words: "rod itself 20kg and 15kg on each side" -> 50. Returns kg or null when there are no plates. */
export function barbellKg(text) {
  const t = String(text || "").toLowerCase();
  const side = t.match(/(\d+(?:\.\d+)?)\s*kg\s*(?:plates?\s*)?(?:on|per|each|a)\s*(?:each\s*|every\s*|one\s*)?side/) || t.match(/(?:each|every|per)\s*side[^\d]{0,12}(\d+(?:\.\d+)?)\s*kg/);
  if (!side) return null;
  const bar = t.match(/(?:rod|bar|barbell)\s*(?:itself|alone|only)?\s*(?:is|was|weighs|weighing|=|of)?\s*(\d+(?:\.\d+)?)\s*kg/) || t.match(/(\d+(?:\.\d+)?)\s*kg\s*(?:rod|bar|barbell)\b/);
  return Math.round(((bar ? Number(bar[1]) : 20) + 2 * Number(side[1])) * 10) / 10; // an unmentioned bar is the standard 20 kg
}

/** Check a user message the way the server does. Returns an error message or null. */
export function checkUserContent({ text = "", attachments = [] } = {}) {
  if (!String(text).trim() && !attachments.length) return "Say something or attach a photo.";
  if (String(text).length > LIMITS.text) return `Keep it under ${LIMITS.text} characters.`;
  if (attachments.length > LIMITS.images) return `Attach up to ${LIMITS.images} photos.`;
  for (const a of attachments) {
    if (a?.type !== "image" || !LIMITS.imageTypes.includes(a.mimeType)) return "Photos must be JPEG, PNG or WebP.";
    if (typeof a.data !== "string" || a.data.length > LIMITS.imageBase64) return "That photo is too large.";
  }
  return null;
}

const cleanQuestion = (q, i) => {
  const text = tidy(q?.text ?? q, 160);
  if (!text) return null;
  const options = (Array.isArray(q?.options) ? q.options : []).map((o) => tidy(o, 40)).filter(Boolean).slice(0, LIMITS.options);
  return { id: tidy(q?.id, 60) || `q${i + 1}`, text, ...(options.length ? { options } : {}), ...(q?.optional ? { optional: true } : {}) };
};

const cleanTable = (t) => {
  if (!t || typeof t !== "object" || !Array.isArray(t.columns) || !Array.isArray(t.rows)) return null;
  const columns = t.columns.slice(0, 6).map((c) => tidy(c, 24));
  const rows = t.rows.slice(0, 40).map((r) => (Array.isArray(r) ? r.slice(0, columns.length).map((c) => tidy(c, 40)) : null)).filter(Boolean);
  return columns.length && rows.length ? { ...(tidy(t.title, 60) ? { title: tidy(t.title, 60) } : {}), columns, rows } : null;
};
// Flow state is opaque JSON the server hands back to the client and the client returns with the next message.
const cleanFlow = (f) => {
  if (!f || typeof f !== "object" || typeof f.id !== "string" || !f.state || typeof f.state !== "object") return null;
  try { const json = JSON.stringify(f.state); return json.length <= LIMITS.flowState ? { id: tidy(f.id, 24), state: JSON.parse(json) } : null; } catch { return null; }
};
const extras = (raw) => { const table = cleanTable(raw.table), flow = cleanFlow(raw.flow); return { ...(table ? { table } : {}), ...(flow ? { flow } : {}) }; };

/**
 * Turn whatever a model or server returned into a contract turn, or null when unusable.
 * { type: "message", text } | { type: "clarify", text, questions, suggestions, requestImage } | { type: "proposal", text, proposal }
 */
export function sanitizeTurn(raw, { domain } = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = isDomain(raw.domain) ? raw.domain : isDomain(domain) ? domain : null;
  const text = tidy(raw.text, 500);
  const type = TURN_TYPES.includes(raw.type) ? raw.type : null;
  if (type === "proposal") {
    const pd = isDomain(raw.proposal?.domain) ? raw.proposal.domain : d;
    // One entry (`entry`) or several (`entries`). Every item must be valid: a subset is never passed on silently.
    const rawList = Array.isArray(raw.proposal?.entries) ? raw.proposal.entries : raw.proposal?.entry ? [raw.proposal.entry] : [];
    if (!rawList.length || rawList.length > LIMITS.entries) return null;
    const entries = rawList.map((e) => cleanEntry(pd, e));
    if (entries.some((e) => !e)) return null;
    const confidence = ["low", "medium", "high"].includes(raw.proposal.confidence) ? raw.proposal.confidence : "medium";
    return {
      type, domain: pd, text: text || "Here is what I'll add. Check it and confirm.",
      ...extras(raw),
      proposal: { domain: pd, entries, entry: entries[0], editable: ENTRIES[pd].editable, confidence, ...(tidy(raw.proposal.note, 200) ? { note: tidy(raw.proposal.note, 200) } : {}) },
    };
  }
  if (type === "clarify") {
    const questions = (Array.isArray(raw.questions) ? raw.questions : []).map(cleanQuestion).filter(Boolean).slice(0, LIMITS.questions);
    if (!questions.length && !raw.requestImage) return null;
    const suggestions = (Array.isArray(raw.suggestions) ? raw.suggestions : []).map((s) => tidy(s, 40)).filter(Boolean).slice(0, LIMITS.options);
    const req = raw.requestImage;
    const requestImage = req ? { reason: tidy(req?.reason ?? req, 160) || "A photo helps me estimate the portion.", optional: req?.optional !== false } : null;
    return { type, domain: d, text: text || questions[0]?.text || "Can you tell me a bit more?", questions, suggestions, requestImage, ...extras(raw) };
  }
  if (type === "message" && text) {
    const chips = (Array.isArray(raw.suggestions) ? raw.suggestions : []).filter((c) => c && ["restart", "skip"].includes(c.action)).map((c) => ({ label: tidy(c.label, 30) || "Start over", action: c.action })).slice(0, 2);
    return { type, domain: d, text, ...(chips.length ? { suggestions: chips } : {}), ...extras(raw) };
  }
  return null;
}
