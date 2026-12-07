// An offline adapter that speaks the same contract as the server (docs/chat-api.md), with rules instead of a model.
// It is stateless like the real thing: every call gets the history, so it can run in tests and without an API key.
// It also shows the intended behaviour: ask until the entry is good enough, ask for a photo, then propose.
import { isDomain, sanitizeTurn, barbellKg, DOMAINS } from "../schema.js";

const WORDS = { a: 1, an: 1, one: 1, half: 0.5, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const countOf = (s) => { const n = Number(s); return Number.isFinite(n) && s !== "" ? n : WORDS[String(s).toLowerCase()] ?? null; };
const COUNT = "(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|half)";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const r1 = (n) => Math.round(n * 10) / 10;

// ---- foods we can estimate ---------------------------------------------------------------------------------------
// per: kcal, protein, carbs, fat, fibre per 100 g. unit: grams of one piece/serving.
// `slots(ctx)` are the things we must know before guessing a number (asked one at a time); `guess` fills them when a photo stands in.
// `build(v, ctx)` returns one or more { name, grams, per, k } items. One message can name many foods: every one is accounted for.
const num1 = (re, t) => { const m = t.match(re); return m ? Number(m[1]) : null; };
const FOODS = [
  { key: "banana", re: /\bbananas?\b/, name: "Banana", unit: 118, per: [89, 1.1, 23, 0.3, 2.6] },
  { key: "egg", re: /\beggs?\b/, name: "Egg", unit: 50, per: [143, 12.6, 0.7, 9.5, 0],
    // "2 eggs, 1 had entire yolk": whole egg or yolk only changes the numbers a lot, so ask instead of guessing.
    slots: (ctx) => (/yolk/.test(ctx.all) ? [{
      id: "eggs", text: ctx.n > 1 ? `Of the ${ctx.n} eggs, how many were whole and how many yolk only?` : "Was the egg whole or yolk only?",
      options: ctx.n > 1 ? ["Both whole", "1 whole, 1 yolk only", "Both yolk only"] : ["Whole egg", "Yolk only"],
      read: (a) => {
        const n = ctx.n;
        if (/(both|all|every).{0,6}whole/.test(a) || (n === 1 && /whole/.test(a) && !/yolk/.test(a))) return [n, 0];
        if (/yolks?\s*only|only\s*(the\s*)?yolks?|(both|all).{0,6}yolk/.test(a) && !/whole/.test(a)) return [0, n];
        const w = a.match(new RegExp(`${COUNT}\\s*whole`));
        if (w && countOf(w[1]) <= n) return [countOf(w[1]), n - countOf(w[1])];
        return /whole/.test(a) && /yolk/.test(a) && n > 1 ? [1, n - 1] : null;
      },
    }] : []),
    guess: (ctx) => [ctx.n, 0],
    build: (v, ctx) => {
      const [w, y] = v.eggs || [ctx.n, 0];
      return [
        ...(w ? [{ name: w > 1 ? `Whole egg x${w}` : "Whole egg", grams: 50 * w, per: [143, 12.6, 0.7, 9.5, 0], k: 1 }] : []),
        ...(y ? [{ name: y > 1 ? `Egg yolk x${y}` : "Egg yolk", grams: 17 * y, per: [322, 15.9, 3.6, 26.5, 0], k: 1 }] : []),
      ];
    } },
  { key: "bread", re: /\b(sourdough|sardough|bread|toast)\b/, name: "Sourdough bread", per: [270, 9, 52, 2, 2.4],
    count: (t) => { for (const m of t.matchAll(new RegExp(`${COUNT}\\s*(?:slices?|pieces?)`, "g"))) if (!/^(a|an)$/.test(m[1])) return countOf(m[1]); return 1; },
    slots: () => [{ id: "slice", text: "How big was the slice of bread?", options: ["Thin (~30 g)", "Regular (~45 g)", "Thick (~65 g)"],
      read: (a) => ({ thin: 30, regular: 45, thick: 65 }[a.match(/\b(thin|regular|thick)\b/)?.[1]] ?? num1(/(?:slice|bread)\s*(?:is|was|of|about|~)?\s*(\d+)\s*g\b/, a)) }],
    guess: () => 45,
    build: (v, ctx) => [{ name: ctx.n > 1 ? `Sourdough bread x${ctx.n}` : "Sourdough bread", grams: Math.round(v.slice * ctx.n), per: [270, 9, 52, 2, 2.4], k: 1 }] },
  { key: "hummus", re: /\b(hummus|humus|hommus|houmous)\b/, name: "Hummus", per: [166, 8, 14.3, 9.6, 6],
    slots: () => [{ id: "amount", text: "How much hummus did you have?", options: ["1 tbsp (~15 g)", "2 tbsp (~30 g)", "3 tbsp (~45 g)"],
      read: (a) => { const tb = num1(/(\d+(?:\.\d+)?)\s*(?:tbsp|tablespoons?|spoons?)/, a); return tb ? tb * 15 : num1(/(?:hummus|humus)\D{0,20}(\d+)\s*g\b/, a); } }],
    guess: () => 30,
    build: (v) => [{ name: "Hummus", grams: Math.round(v.amount), per: [166, 8, 14.3, 9.6, 6], k: 1 }] },
  { key: "roti", re: /\b(rotis?|chapatis?|phulkas?)\b/, name: "Roti", unit: 40, per: [297, 9.8, 51, 7.5, 4] },
  { key: "apple", re: /\bapples?\b/, name: "Apple", unit: 180, per: [52, 0.3, 14, 0.2, 2.4] },
  { key: "idli", re: /\bidlis?\b/, name: "Idli", unit: 40, per: [146, 4.5, 30, 0.4, 1.5] },
  { key: "dosa", re: /\bdosas?\b/, name: "Plain dosa", unit: 100, per: [168, 3.9, 29, 3.7, 1.5] },
  { key: "rice", re: /\brice\b/, name: "Cooked rice", unit: 150, per: [130, 2.7, 28, 0.3, 0.4] },
  { key: "dal", re: /\b(dal|daal)\b/, name: "Dal", unit: 200, per: [116, 7, 17, 2.5, 4] },
  { key: "milk", re: /\bmilk\b/, name: "Milk", unit: 240, per: [61, 3.2, 4.8, 3.3, 0] },
  { key: "pizza", re: /\bpizzas?\b/, name: "Pizza", per: [266, 11, 33, 10, 2.3],
    slots: () => [
      { id: "size", text: "How big was the pizza?", options: ["Small", "Medium", "Large"], read: (t) => t.match(/\b(small|medium|large)\b/)?.[1] },
      { id: "topping", text: "What toppings did it have?", options: ["Margherita", "Veg", "Chicken", "Pepperoni"], read: (t) => t.match(/\b(margherita|cheese|veg|veggie|chicken|pepperoni)\b/)?.[1] },
      { id: "crust", text: "What was the crust like?", options: ["Thin crust", "Regular crust", "Thick crust", "Cheese burst"], read: (t) => t.match(/\b(thin|regular|thick|cheese[- ]?burst|stuffed)\b/)?.[1] },
      { id: "slices", text: "How many slices did you eat?", options: ["1 slice", "2 slices", "3 slices", "4 slices"], read: (t) => { for (const m of t.matchAll(new RegExp(`${COUNT}\\s*(?:slices?|pieces?)`, "g"))) if (!/^(a|an)$/.test(m[1])) return countOf(m[1]); return null; } },
    ],
    image: "Or attach a photo of it and I'll estimate the portion and calories.",
    guess: () => ({ size: "medium", topping: "margherita", crust: "regular", slices: 2 }),
    build: (v) => {
      const slice = { small: 55, medium: 80, large: 110 }[v.size] ?? 80;
      const crust = /thin/.test(v.crust) ? [0.85, 0.88] : /thick/.test(v.crust) ? [1.15, 1.12] : /burst|stuffed/.test(v.crust) ? [1.2, 1.2] : [1, 1];
      const top = { chicken: 1.04, pepperoni: 1.12, veg: 0.97, veggie: 0.97, cheese: 1.05 }[v.topping] ?? 1;
      const kind = !v.topping || v.topping === "cheese" ? "margherita" : v.topping;
      return [{ name: cap(`${kind} pizza`), grams: Math.round(Number(v.slices) * slice * crust[0]), per: [266, 11, 33, 10, 2.3], k: crust[1] * top }];
    } },
];

const GENERIC = [180, 7, 22, 7, 2]; // unknown food: a rough, middle-of-the-road guess

const stripFiller = (t) => t
  .replace(/^(i\s+)?(just\s+)?(had|ate|eaten|eat|have)\s+/i, "")
  .replace(new RegExp(`^${COUNT}\\s*(?:slices?|pieces?|bowls?|cups?|plates?|glass(?:es)?|servings?)?\\s*(?:of\\s+)?`, "i"), "")
  .replace(/\s+(for|at|in the)\s+(breakfast|lunch|dinner|snack|morning|evening).*$/i, "")
  .replace(/[.!?]+$/, "").trim();

// ---- reading the thread --------------------------------------------------------------------------------------------
const threadOf = (history, text) => {
  const lastProposal = history.map((h) => h.type === "proposal").lastIndexOf(true);
  const isLabel = (x) => DOMAINS.some((d) => d.label.toLowerCase() === String(x).trim().toLowerCase());
  const mine = history.slice(lastProposal + 1).filter((h) => h.role === "user").map((h) => h.text);
  return [...mine, text].filter((x) => x && !isLabel(x));
};

const detectDomain = (t) => {
  const label = DOMAINS.find((d) => d.label.toLowerCase() === t.trim().toLowerCase());
  if (label) return label.id;
  if (/\b(water|glass(es)?|bottle|litres?|liters?|ml|hydrat|drank|drink)\b/.test(t) && !/\bmilk\b/.test(t)) return "hydration";
  if (/\b(meditat|mindful|breath|calm|zen)/.test(t)) return "mind";
  if (/\b(workout|work out|ran|run|running|jog|gym|walk|walked|cycl|bike|swim|lift|exercise|yoga|hiit|push-?ups?|squats?|cardio)\b/.test(t)) return "body";
  if (/\b(ate|eat|eaten|had|food|meal|breakfast|lunch|dinner|snack|calories)\b/.test(t) || FOODS.some((f) => f.re.test(t))) return "nutrition";
  return null;
};

const clarify = (text, q, opts = {}) => ({
  type: "clarify", text,
  questions: [{ id: q.id, text: q.text, ...(q.options ? { options: q.options } : {}), ...(q.optional ? { optional: true } : {}) }],
  suggestions: q.options || [],
  requestImage: opts.image ? { reason: opts.image, optional: true } : null,
});
const propose = (domain, entries, text, confidence, note) => ({
  type: "proposal", domain, text, proposal: { domain, entries: Array.isArray(entries) ? entries : [entries], confidence, ...(note ? { note } : {}) },
});

// ---- the four domains ----------------------------------------------------------------------------------------------
const foodsIn = (t) => FOODS.map((f) => ({ f, i: t.search(f.re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.f);
const countOfFood = (f, t) => f.count ? f.count(t) : (() => { const m = t.match(new RegExp(`${COUNT}\\s*(?:x\\s*)?${f.re.source}`)); return m ? countOf(m[1]) ?? 1 : 1; })();

function nutrition(thread, hasPhoto) {
  const t = thread.join(" ").toLowerCase();
  const answers = thread.slice(1).join(" ").toLowerCase(); // everything after the first message answers our questions
  const gramsSaid = t.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)\b/) || t.match(/~(\d+)\s*g\b/);
  const photoNote = "Estimated from your photo, so adjust the weight if you know it.";
  const found = foodsIn(t);

  if (found.length) {
    // Walk every food in the order it was mentioned and collect what each needs. Ask about the first unknown; never drop or guess one.
    const items = [];
    let guessed = false;
    for (const f of found) {
      const ctx = { n: countOfFood(f, t), all: t };
      const v = {};
      for (const slot of f.slots?.(ctx) || []) {
        // Slots are read from the whole thread; ones that depend on our own options (eggs) only from the answers.
        const read = slot.read(f.key === "egg" ? answers : t);
        if (read != null) v[slot.id] = read;
        else if (hasPhoto) { v[slot.id] = f.key === "egg" ? f.guess(ctx) : f.guess(ctx)?.[slot.id] ?? f.guess(ctx); guessed = true; }
        else return clarify(items.length || found.length > 1 ? `Got it. A bit more about the ${f.name.toLowerCase()}.` : "That can vary a lot. Let me ask a few quick things.", slot,
          f.image && !Object.keys(v).length ? { image: f.image } : {});
      }
      if (f.build) items.push(...f.build(v, ctx));
      else {
        const grams = gramsSaid && found.length === 1 ? Number(gramsSaid[1]) : Math.round(ctx.n * f.unit);
        items.push({ name: ctx.n > 1 && !(gramsSaid && found.length === 1) ? `${f.name} x${ctx.n}` : f.name, grams, per: f.per, k: 1 });
      }
    }
    const entries = items.map((i) => entryFrom(i.per, i.grams, i.k, i.name));
    const names = entries.map((e) => e.name).join(", ");
    return propose("nutrition", entries, `I found ${entries.length === 1 ? "this" : `${entries.length} items`}: ${names}. If I missed anything, tell me and I'll add it.`,
      guessed ? "low" : "medium", guessed ? photoNote : undefined);
  }

  // Not a food we know: gather what we need to estimate it.
  const name = cap(stripFiller(thread[0] || "").slice(0, 60));
  if (name.length < 2) return clarify("What did you eat?", { id: "food", text: "What did you eat or drink?" });
  if (hasPhoto || gramsSaid) {
    const grams = gramsSaid ? Number(gramsSaid[1]) : 200;
    return propose("nutrition", [entryFrom(GENERIC, grams, 1, name)], gramsSaid ? "Here's a rough estimate." : "Thanks, that helps! Here's a rough estimate from the photo.", "low", gramsSaid ? "I don't know this food, so this is a rough guess. Edit the numbers if you have the label." : photoNote);
  }
  return clarify(`I don't have "${name}" yet. Help me estimate it.`, { id: "portion", text: "How much did you have?", options: ["Small (~100 g)", "Regular (~200 g)", "Large (~300 g)"] },
    { image: "A photo of the plate helps me estimate the portion and calories." });
}

const entryFrom = (per, grams, k, name) => ({
  name, grams,
  calories: (grams * per[0] * k) / 100, protein: r1((grams * per[1] * k) / 100), carbs: r1((grams * per[2] * k) / 100),
  fat: r1((grams * per[3] * k) / 100), fiber: r1((grams * per[4]) / 100),
});

const minutesIn = (t) => {
  if (/half an hour|half hour/.test(t)) return 30;
  if (/\b(an|one|1) hour\b/.test(t)) return 60;
  const h = t.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\b/);
  if (h) return Math.round(Number(h[1]) * 60);
  const m = t.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  return m ? Number(m[1]) : null;
};
const DURATIONS = ["5 min", "10 min", "15 min", "20 min", "30 min"];

function mind(thread) {
  const t = thread.join(" ").toLowerCase();
  const minutes = minutesIn(t);
  if (!minutes) return clarify("Nice. A quiet moment counts.", { id: "minutes", text: "How long did you sit for?", options: DURATIONS });
  const kind = /breath/.test(t) ? "breathing" : /mindful/.test(t) ? "mindfulness" : "meditation";
  return propose("mind", { minutes, kind }, "Here's your session.", "high");
}

function hydration(thread) {
  const t = thread.join(" ").toLowerCase();
  let ml = null;
  const l = t.match(/(\d+(?:\.\d+)?)\s*(?:l|litres?|liters?)\b/), m = t.match(/(\d+)\s*ml\b/);
  if (m) ml = Number(m[1]);
  else if (l) ml = Number(l[1]) * 1000;
  else {
    const per = { glass: 250, glasses: 250, cup: 250, cups: 250, bottle: 500, bottles: 500 };
    const g = t.match(new RegExp(`${COUNT}?\\s*(glass(?:es)?|cups?|bottles?)`));
    if (g) ml = (g[1] ? countOf(g[1]) ?? 1 : 1) * per[g[2]];
  }
  if (!ml) return clarify("Let's log it.", { id: "amount", text: "How much did you drink?", options: ["1 glass", "2 glasses", "1 bottle (500 ml)", "1 litre"] });
  return propose("hydration", { ml }, "Here's the water I'll add.", "high");
}

// ---- strength work ------------------------------------------------------------------------------------------------
// Words people use -> a catalogue exercise (ids match src/utils/exercises.js). Checked in order.
const LIFTS = [
  { re: /\bincline\b/, id: "bench-incline", name: "Incline dumbbell press" },
  { re: /\bbench\b|chest press|(?:lie|lay|lying|laying|lied|lain)\b[^.]{0,25}\bbench|chest\s+(?:pull|push|lift)|chest[^.]{0,40}\b(?:rod|barbell|bar)\b|\b(?:rod|barbell|bar)\b[^.]{0,40}chest/, id: "bench", name: "Bench press" },
  { re: /\bdeadlifts?\b/, id: "deadlift", name: "Deadlift" },
  { re: /\bsquats?\b/, id: "squat", name: "Squats" },
  { re: /\bpull-?ups?\b/, id: "pullup", name: "Pull-ups" },
  { re: /\bpush-?ups?\b/, id: "pushup", name: "Push-ups", bodyweight: true },
  { re: /\b(?:lat\s*pull\s*down|pulldown)\b/, id: "lat-pull", name: "Lat pulldown" },
  { re: /\b(?:overhead|shoulder|military)\s*press\b|\bohp\b/, id: "ohp", name: "Overhead press" },
  { re: /\bcurls?\b/, id: "curl", name: "Bicep curls" },
  { re: /\bleg\s*press\b/, id: "leg-press", name: "Leg press" },
];
const PARTS = {
  chest: ["Bench press", "Incline dumbbell press", "Push-ups"],
  back: ["Deadlift", "Pull-ups", "Lat pulldown"],
  legs: ["Squats", "Leg press", "Deadlift"],
  shoulders: ["Overhead press", "Dumbbell fly", "Lateral raise"],
  arms: ["Bicep curls", "Tricep pushdown", "Tricep dips"],
};
const partOf = (t) => Object.keys(PARTS).find((p) => new RegExp(`\\b${p}\\b`).test(t)) || (/\bbiceps?|triceps?|\barms?\b/.test(t) ? "arms" : null);
const LIFT_BY_NAME = Object.fromEntries(LIFTS.map((l) => [l.name.toLowerCase(), l]));
const tidyNum = (n) => Math.round(n * 10) / 10;

// The slots the user said "skip" to: a reply of exactly "skip" answers the question asked just before it.
function skippedSlots(history, text) {
  const out = new Set();
  const all = [...history, { role: "user", text }];
  all.forEach((h, i) => {
    if (h.role !== "user" || !/^\s*skip\b/i.test(h.text || "")) return;
    for (let j = i - 1; j >= 0; j--) if (all[j].role === "assistant" && all[j].questions?.[0]) { out.add(all[j].questions[0].id); break; }
  });
  return out;
}

// What the person answered to each question we asked: { reps: "12 -> 8", ... } (the latest reply after the question).
function answersByQuestion(history, text) {
  const all = [...history, { role: "user", text }];
  const out = {};
  all.forEach((h, i) => {
    if (h.role !== "assistant" || !h.questions?.[0]) return;
    // Replies before the next assistant turn: the last one counts (an earlier one may have been unusable).
    const replies = [];
    for (const x of all.slice(i + 1)) { if (x.role === "assistant") break; if (x.text) replies.push(x.text); }
    if (replies.length) out[h.questions[0].id] = replies.at(-1);
  });
  return out;
}

/**
 * Reps in plain words, as one entry per set: "12 -> 8", "12,10,8", "12-10-8", "12 then 8", "3x10", "3 sets of 10", "10 reps",
 * and weights per set ("12 @ 50kg, 8 @ 55kg"). `answer` is a reply to "how many reps?" (a bare number or a list is fine there).
 */
export function parseReps(text, { answer = false } = {}) {
  const t = String(text || "").toLowerCase();
  const perSet = [...t.matchAll(/(\d{1,3})\s*(?:reps?\s*)?(?:@|at|x|×|with)\s*(\d+(?:\.\d+)?)\s*kgs?/g)];
  if (perSet.length) return perSet.map((m) => ({ reps: Number(m[1]), kg: Number(m[2]) }));
  const nSets = t.match(/(\d+)\s*sets?\s*(?:of|x|×|with)\s*(\d{1,3})\b(?!\s*kg)/) || t.match(/\b(\d+)\s*[x×]\s*(\d{1,3})\b(?!\s*kg)/);
  if (nSets) return Array.from({ length: Math.min(20, Number(nSets[1])) }, () => ({ reps: Number(nSets[2]) }));
  if (answer || /\breps?\b/.test(t)) {
    const list = t.match(/\b\d{1,3}(?:\s*(?:->|→|=>|-|–|—|,|\/|then|and|to)\s*\d{1,3})+\b(?!\s*kg)/);
    if (list) return list[0].split(/\D+/).filter(Boolean).slice(0, 20).map((n) => ({ reps: Number(n) }));
  }
  const one = t.match(/(\d{1,3})\s*reps?\b/) || (answer && t.match(/^\s*(\d{1,3})\s*$/));
  return one ? [{ reps: Number(one[1]) }] : null;
}

function strength(thread, t, last, skipped, lastText, answers = {}) {
  const found = LIFTS.find((l) => l.re.test(t)) || LIFT_BY_NAME[[...thread].reverse().map((x) => x.toLowerCase().trim()).find((x) => LIFT_BY_NAME[x])];
  const part = partOf(t);
  if (!found) {
    if (skipped.has("exercise")) return propose("body", { name: part ? `${cap(part)} workout` : "Weight training", sets: [{ reps: 10, kg: 0 }] }, "Here's a rough entry.", "low", "You skipped the exercise, so I assumed 1 set of 10 reps. Edit it if you can.");
    const options = PARTS[part] || ["Bench press", "Squats", "Deadlift", "Pull-ups"];
    return clarify(part ? `${cap(part)} day, nice.` : "Strength work, nice.", { id: "exercise", text: "Which exercise was it?", options, optional: true });
  }
  // Weight: plate maths first ("rod 20kg, 15kg each side" = 50), else the number next to "kg".
  let kg = barbellKg(t);
  if (kg == null) { const m = t.match(/(\d+(?:\.\d+)?)\s*(?:kgs?|kilos?)\b/); kg = m ? Number(m[1]) : null; }
  if (kg == null && answers.weight && /^\s*\d+(?:\.\d+)?\s*(?:kgs?)?\s*$/.test(answers.weight)) kg = parseFloat(answers.weight);
  if (kg == null && found.bodyweight) kg = 0;
  if (kg == null && skipped.has("weight")) kg = 0;
  const setsM = t.match(/(\d+)\s*sets?\b/) || t.match(new RegExp(`\\b${COUNT}\\s+(?:sets?|chest|bench|squats?|deadlifts?|pull|push|curls?)`));
  const sets = setsM ? countOf(setsM[1]) : null;
  const repAnswer = answers.reps != null ? parseReps(answers.reps, { answer: true }) : null;
  const list = repAnswer || parseReps(t);
  if (kg == null && list?.some((x) => x.kg != null)) kg = 0;
  if (kg == null) return clarify(`${found.name}, nice.`, { id: "weight", text: "How much weight was on the bar or in your hands (kg)?", optional: true });
  if (!list && !skipped.has("reps")) return clarify(`${found.name}${kg ? ` at ${tidyNum(kg)} kg` : ""}, got it.`, { id: "reps", text: "How many reps did you do?", options: ["5", "8", "10", "12"], optional: true });
  const assumed = [];
  let setList = list;
  if (!setList) { setList = [{ reps: 10 }]; assumed.push("10 reps"); if (!sets) assumed.push("1 set"); }
  if (setList.length === 1 && sets > 1) setList = Array.from({ length: Math.min(20, sets) }, () => setList[0]);
  const entry = { name: found.name, exerciseId: found.id, sets: setList.map((x) => ({ reps: x.reps, kg: x.kg ?? kg ?? 0 })) };
  const n = entry.sets.length, kgs = [...new Set(entry.sets.map((x) => x.kg))];
  const said = n === 1 ? `${entry.sets[0].reps} reps` : `${entry.sets.map((x) => x.reps).join(", ")} reps`;
  // Duration is never needed for sets and reps.
  return propose("body", entry, `${n} set${n > 1 ? "s" : ""} of ${found.name.toLowerCase()} (${said})${kgs.length === 1 && kgs[0] ? ` at ${tidyNum(kgs[0])} kg` : ""}${barbellKg(t) != null ? ", bar and plates added up" : ""}.`,
    assumed.length ? "medium" : "high", assumed.length ? `I assumed ${assumed.join(" and ")}. Edit it if that's off.` : undefined);
}

function body(thread, hasPhoto, history, content) {
  const answers = answersByQuestion(history, content.text || "");
  const t = thread.join(" ").toLowerCase();
  const lastText = (content.text || "").toLowerCase();
  const last = history.at(-1)?.questions?.[0]?.id;
  const skipped = skippedSlots(history, content.text || "");
  const minutes = minutesIn(t);
  const isStrength = LIFTS.some((l) => l.re.test(t)) || partOf(t) || /\b(sets?|reps?|barbell|dumbbells?|weights?|lift\w*|kg|rod|plates?)\b/.test(t);
  if (isStrength && !/\b(ran|run|running|jog\w*|swim\w*|cycl\w*|yoga|walk\w*)\b/.test(t)) return strength(thread, t, last, skipped, lastText, answers);

  const names = [[/\b(ran|run|running|jog\w*)\b/, "Running"], [/\bwalk\w*/, "Walking"], [/\b(cycl\w*|bike|biking)\b/, "Cycling"], [/\bswim\w*/, "Swimming"], [/\byoga\b/, "Yoga"], [/\bhiit\b/, "HIIT"], [/\bcardio\b/, "Cardio"]];
  const name = names.find(([re]) => re.test(t))?.[1] || cap(stripFiller(thread[0] || "").replace(/\b\d+\s*(m|min|mins|minutes?|hours?)\b/g, "").trim()).slice(0, 40);
  if (name.length < 2) return clarify("Nice work!", { id: "what", text: "What did you do?", options: ["Running", "Walking", "Cycling", "Weight training", "Yoga"] });
  let mins = minutes ?? (last === "minutes" && /^\s*\d+\s*$/.test(lastText) ? Number(lastText) : null);
  if (mins == null && skipped.has("minutes")) mins = 30;
  if (mins == null) return clarify(`${name}, nice.`, { id: "minutes", text: "How long was it?", options: ["15 min", "30 min", "45 min", "60 min"], optional: true });
  const intensity = /\b(light|easy|gentle|slow)\b/.test(t) ? "light" : /\b(hard|intense|heavy|fast)\b/.test(t) ? "hard" : "moderate";
  return propose("body", { name, minutes: mins, intensity }, "Here's the workout I'll add.", "medium", skipped.has("minutes") ? "You skipped the time, so I assumed 30 min. Edit it if that's off." : undefined);
}

const skipAny = (history, text) => skippedSlots(history, text).size > 0;
const DOMAIN_FNS = { nutrition, mind, body, hydration };

/** The mock adapter. `delay` (ms) imitates thinking time; tests pass 0. */
export function createMockAdapter({ delay = 450 } = {}) {
  const wait = () => (delay ? new Promise((r) => setTimeout(r, delay)) : Promise.resolve());
  return {
    name: "mock",
    async createConversation() { return { id: `mock-${Date.now().toString(36)}` }; },
    async sendMessage({ domain, content, history = [] }) {
      await wait();
      const thread = threadOf(history, content.text || "");
      const hasPhoto = Boolean(content.attachments?.length) || history.slice(history.map((h) => h.type === "proposal").lastIndexOf(true) + 1).some((h) => h.attachments?.length);
      let d = isDomain(domain) ? domain : detectDomain(thread.join(" ").toLowerCase());
      // A bare "Nutrition" / "Mind" typed instead of tapped.
      if (!isDomain(domain) && d && DOMAINS.some((x) => x.label.toLowerCase() === (content.text || "").trim().toLowerCase())) {
        return { message: { type: "message", domain: d, text: `Tell me in a few words what you did.` } };
      }
      if (!d) {
        return { message: { type: "clarify", text: "I want to put this in the right place.", questions: [{ id: "domain", text: "Which area is this for?", options: DOMAINS.map((x) => x.label) }], suggestions: DOMAINS.map((x) => x.label), requestImage: null } };
      }
      // Same validation the real server applies, so the mock can never hand the UI something the contract forbids.
      return { message: sanitizeTurn({ domain: d, ...DOMAIN_FNS[d](thread, hasPhoto || skipAny(history, content.text), history, content) }, { domain: d }) };
    },
    async confirm() { return { status: "confirmed" }; },
    async cancel() { return { status: "cancelled" }; },
  };
}
