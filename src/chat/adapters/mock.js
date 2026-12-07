// An offline adapter that speaks the same contract as the server (docs/chat-api.md), with rules instead of a model.
// It is stateless like the real thing: every call gets the history, so it can run in tests and without an API key.
// It also shows the intended behaviour: ask until the entry is good enough, ask for a photo, then propose.
import { cleanEntry, isDomain, sanitizeTurn, DOMAINS } from "../schema.js";

const WORDS = { a: 1, an: 1, one: 1, half: 0.5, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const countOf = (s) => { const n = Number(s); return Number.isFinite(n) && s !== "" ? n : WORDS[String(s).toLowerCase()] ?? null; };
const COUNT = "(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|half)";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const r1 = (n) => Math.round(n * 10) / 10;

// ---- foods we can estimate ---------------------------------------------------------------------------------------
// per100g: kcal and grams; unit: one piece/serving in grams. `ask` marks foods that are too abstract to guess.
const FOODS = [
  { key: "banana", re: /\bbananas?\b/, name: "Banana", unit: 118, per: [89, 1.1, 23, 0.3, 2.6] },
  { key: "egg", re: /\beggs?\b/, name: "Egg", unit: 50, per: [143, 12.6, 0.7, 9.5, 0] },
  { key: "roti", re: /\b(rotis?|chapatis?|phulkas?)\b/, name: "Roti", unit: 40, per: [297, 9.8, 51, 7.5, 4] },
  { key: "apple", re: /\bapples?\b/, name: "Apple", unit: 180, per: [52, 0.3, 14, 0.2, 2.4] },
  { key: "idli", re: /\bidlis?\b/, name: "Idli", unit: 40, per: [146, 4.5, 30, 0.4, 1.5] },
  { key: "dosa", re: /\bdosas?\b/, name: "Plain dosa", unit: 100, per: [168, 3.9, 29, 3.7, 1.5] },
  { key: "rice", re: /\brice\b/, name: "Cooked rice", unit: 150, per: [130, 2.7, 28, 0.3, 0.4] },
  { key: "dal", re: /\b(dal|daal)\b/, name: "Dal", unit: 200, per: [116, 7, 17, 2.5, 4] },
  { key: "milk", re: /\bmilk\b/, name: "Milk", unit: 240, per: [61, 3.2, 4.8, 3.3, 0] },
  {
    key: "pizza", re: /\bpizzas?\b/, name: "Pizza", ask: true, per: [266, 11, 33, 10, 2.3],
    slots: [
      { id: "size", text: "How big was the pizza?", options: ["Small", "Medium", "Large"], read: (t) => t.match(/\b(small|medium|large)\b/)?.[1] },
      { id: "topping", text: "What toppings did it have?", options: ["Margherita", "Veg", "Chicken", "Pepperoni"], read: (t) => t.match(/\b(margherita|cheese|veg|veggie|chicken|pepperoni)\b/)?.[1] },
      { id: "crust", text: "What was the crust like?", options: ["Thin crust", "Regular crust", "Thick crust", "Cheese burst"], read: (t) => t.match(/\b(thin|regular|thick|cheese[- ]?burst|stuffed)\b/)?.[1] },
      { id: "slices", text: "How many slices did you eat?", options: ["1 slice", "2 slices", "3 slices", "4 slices"], read: (t) => { for (const m of t.matchAll(new RegExp(`${COUNT}\\s*(?:slices?|pieces?)`, "g"))) if (!/^(a|an)$/.test(m[1])) return countOf(m[1]); return null; } },
    ],
    make(v) {
      const slice = { small: 55, medium: 80, large: 110 }[v.size] ?? 80;
      const crust = /thin/.test(v.crust) ? [0.85, 0.88] : /thick/.test(v.crust) ? [1.15, 1.12] : /burst|stuffed/.test(v.crust) ? [1.2, 1.2] : [1, 1];
      const top = { chicken: 1.04, pepperoni: 1.12, veg: 0.97, veggie: 0.97, cheese: 1.05 }[v.topping] ?? 1;
      const grams = Math.round(v.slices * slice * crust[0]);
      const kind = !v.topping || v.topping === "cheese" ? "margherita" : v.topping;
      return { name: cap(`${kind} pizza`), grams, k: crust[1] * top };
    },
  },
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
  questions: [{ id: q.id, text: q.text, ...(q.options ? { options: q.options } : {}) }],
  suggestions: q.options || [],
  requestImage: opts.image ? { reason: opts.image, optional: true } : null,
});
const propose = (domain, entry, text, confidence, note) => {
  const clean = cleanEntry(domain, entry);
  return { type: "proposal", domain, text, proposal: { domain, entry: clean, confidence, ...(note ? { note } : {}) } };
};

// ---- the four domains ----------------------------------------------------------------------------------------------
function nutrition(thread, hasPhoto) {
  const t = thread.join(" ").toLowerCase();
  const food = FOODS.find((f) => f.re.test(t));
  const gramsSaid = t.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)\b/) || t.match(/~(\d+)\s*g\b/);
  const photoNote = "Estimated from your photo, so adjust the weight if you know it.";

  if (food?.ask) {
    const v = Object.fromEntries(food.slots.map((s) => [s.id, s.read(t)]));
    const missing = food.slots.filter((s) => v[s.id] == null);
    if (hasPhoto) {
      const guess = { size: v.size || "medium", topping: v.topping || "margherita", crust: v.crust || "regular", slices: v.slices || 2 };
      const m = food.make(guess);
      return propose("nutrition", entryFrom(food.per, m.grams, m.k, m.name), "Thanks, that helps! Here's my estimate from the photo.", "low", photoNote);
    }
    if (missing.length) {
      const first = !food.slots.some((s) => v[s.id] != null);
      return clarify(first ? "A piece of pizza can be very different. Let me ask a few quick things." : "Got it.", missing[0],
        first ? { image: "Or attach a photo of it and I'll estimate the portion and calories." } : {});
    }
    const m = food.make({ ...v, slices: Number(v.slices) });
    return propose("nutrition", entryFrom(food.per, m.grams, m.k, m.name), "Here's what I'll add.", "medium");
  }

  if (food) {
    const qty = t.match(new RegExp(`${COUNT}\\s*(?:x\\s*)?${food.re.source}`))?.[1];
    const count = qty ? countOf(qty) ?? 1 : 1;
    const grams = gramsSaid ? Number(gramsSaid[1]) : Math.round(count * food.unit);
    return propose("nutrition", entryFrom(food.per, grams, 1, count > 1 && !gramsSaid ? `${food.name} x${count}` : food.name), "Here's what I'll add.", gramsSaid ? "high" : "medium");
  }

  // Not a food we know: gather what we need to estimate it.
  const name = cap(stripFiller(thread[0] || "").slice(0, 60));
  if (name.length < 2) return clarify("What did you eat?", { id: "food", text: "What did you eat or drink?" });
  if (hasPhoto || gramsSaid) {
    const grams = gramsSaid ? Number(gramsSaid[1]) : 200;
    return propose("nutrition", entryFrom(GENERIC, grams, 1, name), gramsSaid ? "Here's a rough estimate." : "Thanks, that helps! Here's a rough estimate from the photo.", "low", gramsSaid ? "I don't know this food, so this is a rough guess. Edit the numbers if you have the label." : photoNote);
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

function body(thread) {
  const t = thread.join(" ").toLowerCase();
  const minutes = minutesIn(t);
  const names = [[/\b(ran|run|running|jog\w*)\b/, "Running"], [/\bwalk\w*/, "Walking"], [/\b(cycl\w*|bike|biking)\b/, "Cycling"], [/\bswim\w*/, "Swimming"], [/\byoga\b/, "Yoga"],
    [/\b(gym|lift\w*|weights?)\b/, "Weight training"], [/\bhiit\b/, "HIIT"], [/\bcardio\b/, "Cardio"]];
  const name = names.find(([re]) => re.test(t))?.[1] || cap(stripFiller(thread[0] || "").replace(/\b\d+\s*(m|min|mins|minutes?|hours?)\b/g, "").trim()).slice(0, 40);
  if (name.length < 2) return clarify("Nice work!", { id: "what", text: "What did you do?", options: ["Running", "Walking", "Cycling", "Weight training", "Yoga"] });
  if (!minutes) return clarify(`${name}, nice.`, { id: "minutes", text: "How long was it?", options: ["15 min", "30 min", "45 min", "60 min"] });
  const intensity = /\b(light|easy|gentle|slow)\b/.test(t) ? "light" : /\b(hard|intense|heavy|fast)\b/.test(t) ? "hard" : "moderate";
  return propose("body", { name, minutes, intensity }, "Here's the workout I'll add.", "medium");
}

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
      return { message: sanitizeTurn({ domain: d, ...DOMAIN_FNS[d](thread, hasPhoto) }, { domain: d }) };
    },
    async confirm() { return { status: "confirmed" }; },
    async cancel() { return { status: "cancelled" }; },
  };
}
