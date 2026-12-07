// The foods the offline parser knows how to estimate, and what must be asked about each ("slots"). A model parser needs none of this:
// it reads the person's words directly. Per 100 g: kcal, protein, carbs, fat, fibre. Pure.
export const WORDS = { a: 1, an: 1, one: 1, half: 0.5, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
export const countOf = (s) => { const n = Number(s); return Number.isFinite(n) && s !== "" ? n : WORDS[String(s).toLowerCase()] ?? null; };
export const COUNT = "(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|half)";
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const r1 = (n) => Math.round(n * 10) / 10;

// ---- foods we can estimate ---------------------------------------------------------------------------------------
// per: kcal, protein, carbs, fat, fibre per 100 g. unit: grams of one piece/serving.
// `slots(ctx)` are the things we must know before guessing a number (asked one at a time); `guess` fills them when a photo stands in.
// `build(v, ctx)` returns one or more { name, grams, per, k } items. One message can name many foods: every one is accounted for.
const num1 = (re, t) => { const m = t.match(re); return m ? Number(m[1]) : null; };
export const FOODS = [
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

export const GENERIC = [180, 7, 22, 7, 2]; // unknown food: a rough, middle-of-the-road guess

export const stripFiller = (t) => t
  .replace(/^(i\s+)?(just\s+)?(had|ate|eaten|eat|have)\s+/i, "")
  .replace(new RegExp(`^${COUNT}\\s*(?:slices?|pieces?|bowls?|cups?|plates?|glass(?:es)?|servings?)?\\s*(?:of\\s+)?`, "i"), "")
  .replace(/\s+(for|at|in the)\s+(breakfast|lunch|dinner|snack|morning|evening).*$/i, "")
  .replace(/[.!?]+$/, "").trim();

export const foodsIn = (t) => FOODS.map((f) => ({ f, i: t.search(f.re) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.f);
export const matchFood = (name) => FOODS.find((f) => f.re.test(String(name).toLowerCase()));
export const countOfFood = (f, t) => f.count ? f.count(t) : (() => { const m = t.match(new RegExp(`${COUNT}\\s*(?:x\\s*)?${f.re.source}`)); return m ? countOf(m[1]) ?? 1 : 1; })();

/** Macros for a weight: { name, grams, calories, protein, carbs, fat, fiber }. `per` is per 100 g, `k` scales it. */
export const entryFrom = (per, grams, k, name) => ({
  name, grams,
  calories: (grams * per[0] * k) / 100, protein: r1((grams * per[1] * k) / 100), carbs: r1((grams * per[2] * k) / 100),
  fat: r1((grams * per[3] * k) / 100), fiber: r1((grams * per[4]) / 100),
});
