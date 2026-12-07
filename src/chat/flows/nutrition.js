// Nutrition flow: what was eaten (one or many items) -> for each item what changes the numbers (size, slices, portion,
// how it was made, or a photo) -> macros -> a read-back table with the proposal. Every item is accounted for.
import { tidy } from "../schema.js";
import { FOODS, GENERIC, matchFood, foodsIn, countOfFood, countOf, cap, stripFiller, entryFrom } from "./foods.js";

const PORTIONS = ["Small (~100 g)", "Regular (~200 g)", "Large (~300 g)"];
const PREPS = ["Fried", "Baked or grilled", "Boiled or steamed", "Raw / as is"];
const PREP_K = { fried: 1.25, baked: 1, boiled: 0.95, raw: 1 };
const NUMERIC = new Set(["amount", "slice", "slices"]);

/** Fields for one item: what its food definition needs, or portion + preparation for a food we have no entry for. */
function itemFields(item, root) {
  const f = FOODS.find((x) => x.key === item.key);
  const photo = Boolean(root._photo);
  if (!f) {
    return [
      {
        slot: "portion", keep: false, type: "number", min: 10, max: 3000, hint: `grams of ${item.name} eaten (small about 100, regular 200, large 300)`,
        ask: () => `How much ${item.name.toLowerCase()} did you have?`, help: () => "A rough weight is fine: “about 150 g”, or tap a size.", chips: PORTIONS,
        image: () => "A photo of the plate helps me estimate the portion and calories.",
        read: (t) => { const g = t.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)\b/i); return g ? Number(g[1]) : /\bsmall\b/i.test(t) ? 100 : /\bregular|medium|normal\b/i.test(t) ? 200 : /\blarge|big\b/i.test(t) ? 300 : undefined; },
        derive: (it) => { if (it.grams) return it.grams; if (photo) { it._guessed = true; return 200; } return undefined; },
        ack: (v, s) => `${s.name}, about ${v} g.`,
      },
      {
        slot: "prep", type: "enum", values: ["fried", "baked", "boiled", "raw"], optional: true, assume: null, hint: "how it was cooked: fried, baked (also grilled), boiled (also steamed) or raw",
        ask: (s) => `How was the ${s.name.toLowerCase()} made?`, chips: PREPS,
        read: (t) => (/\b(fried|deep|oil|butter|pakora|samosa)\b/i.test(t) ? "fried" : /\b(baked|grilled|roast|tandoor|air)/i.test(t) ? "baked" : /\b(boiled|steamed|poached)\b/i.test(t) ? "boiled" : /\b(raw|as is|fresh)\b/i.test(t) ? "raw" : undefined),
        derive: () => (photo ? null : undefined),
      },
    ];
  }
  const ctx = { n: item.n ?? 1, all: (item.said || "").toLowerCase() };
  return (f.slots?.(ctx) || []).map((sl, i) => ({
    slot: sl.id, type: "custom", hint: `${sl.text} Options: ${(sl.options || []).join(" | ")}`,
    ask: () => `${f.name}: ${sl.text}`, help: () => `${sl.text} Pick one, or tell me in your own words.`, chips: sl.options, ...(i === 0 && f.image ? { image: () => f.image } : {}),
    read: (t) => sl.read(String(t).toLowerCase()) ?? undefined,
    coerce: (raw) => {
      if (Array.isArray(raw)) return raw.length === 2 && raw.every((n) => Number.isFinite(Number(n))) && Number(raw[0]) + Number(raw[1]) === ctx.n ? raw.map(Number) : undefined;
      if (typeof raw === "number") return NUMERIC.has(sl.id) && raw > 0 ? raw : undefined;
      return sl.read(String(raw).toLowerCase()) ?? undefined;
    },
    derive: (it) => {
      if (!sl.answerOnly && sl.id !== "eggs") { const v = sl.read((item.said || "").toLowerCase()); if (v != null) return v; }
      if (photo) { it._guessed = true; const g = f.guess?.(ctx); return g && typeof g === "object" && !Array.isArray(g) ? g[sl.id] : g; }
      return undefined;
    },
  }));
}

const listField = {
  slot: "list", type: "foods",
  hint: "Every food or drink they mention, as a list of { name, count?, grams? }. One entry per item; split 'two eggs, one yolk only' into the food and keep the detail in the name. Never merge or drop an item.",
  ask: () => "What did you eat or drink?", help: () => "Tell me the foods, like “2 rotis with dal” or “a piece of pizza”.",
  read: (text) => {
    const found = foodsIn(text.toLowerCase());
    if (found.length) { const g = text.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)\b/); return found.map((f) => ({ name: f.name, ...(g && found.length === 1 ? { grams: Number(g[1]) } : {}) })); }
    const name = cap(stripFiller(text).slice(0, 60));
    const g = text.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)\b/);
    return name.length >= 3 && !/^(skip|yes|no|ok|okay|nothing)$/i.test(name) ? [{ name: g ? name.replace(/\s*\d+\s*(?:g|gm|grams?)\b/i, "").trim() || name : name, ...(g ? { grams: Number(g[1]) } : {}) }] : undefined;
  },
  coerce(raw, scope, root) {
    const list = (Array.isArray(raw) ? raw : [raw]).map((r) => (typeof r === "string" ? { name: r } : r)).filter((r) => r && tidy(r.name, 60).length >= 2).slice(0, 8);
    if (!list.length) return undefined;
    const said = String(root._text || "").slice(0, 300);
    scope.items = list.map((r) => {
      const f = matchFood(r.name);
      const grams = Number(r.grams) > 0 ? Math.min(5000, Math.round(Number(r.grams))) : undefined;
      return { name: f ? f.name : tidy(r.name, 60), ...(f ? { key: f.key, n: Number(r.count) > 0 ? Number(r.count) : countOfFood(f, said.toLowerCase()) } : {}), ...(grams ? { grams } : {}), said };
    });
    return list.map((r) => tidy(r.name, 60));
  },
  ack: (v, s) => (s.items.length > 1 ? `I found ${s.items.length} items: ${s.items.map((i) => i.name).join(", ")}.` : ""),
};

const nutrition = {
  id: "nutrition", domain: "nutrition",
  steps: [
    { id: "list", fields: [listField] },
    { loop: { key: "items", over: true }, steps: [{ id: "detail", fields: (item, root) => itemFields(item, root) }] },
  ],

  async finish(root, { parser, text }) {
    const entries = [];
    let guessed = false, rough = false;
    for (const item of root.items || []) {
      const f = FOODS.find((x) => x.key === item.key);
      if (item._guessed) guessed = true;
      const ctx = { n: item.n ?? 1, all: (item.said || "").toLowerCase() };
      if (f?.build) { for (const b of f.build(item, ctx)) entries.push(entryFrom(b.per, b.grams, b.k, b.name)); continue; }
      if (f) { const grams = item.grams || Math.round(ctx.n * f.unit); entries.push(entryFrom(f.per, grams, 1, ctx.n > 1 && !item.grams ? `${f.name} x${ctx.n}` : f.name)); continue; }
      rough = true;
      const grams = item.portion || 200;
      const est = await parser?.estimate?.({ name: item.name, grams, prep: item.prep || null, text });
      entries.push(entryFrom(Array.isArray(est?.per100g) && est.per100g.length >= 4 ? est.per100g.concat([0]).slice(0, 5) : GENERIC, grams, PREP_K[item.prep] ?? 1, item.name));
    }
    const rounded = entries.map((e) => ({ ...e, calories: Math.round(e.calories) }));
    const table = { title: "What I'll add", columns: ["Item", "g", "kcal", "P", "C", "F"], rows: rounded.map((e) => [e.name, String(e.grams), String(e.calories), String(e.protein), String(e.carbs), String(e.fat)]) };
    return {
      entries: rounded, table, confidence: guessed || rough ? "low" : "medium",
      text: `I found ${rounded.length === 1 ? "this" : `${rounded.length} items`}: ${rounded.map((e) => e.name).join(", ")}. If I missed anything, tell me and I'll add it.`,
      note: guessed ? "Estimated from your photo, so adjust the weight if you know it." : rough ? "I don't know this food, so these numbers are a rough guess. Edit them if you have the label." : undefined,
    };
  },
};
export default nutrition;
export { countOf };
