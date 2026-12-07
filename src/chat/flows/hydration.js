// Hydration flow: how much water (glasses, bottles, ml or litres) -> proposal. Time of day is not stored: the water log has no timestamp.
import { num } from "./read.js";

const PER = { glass: 250, glasses: 250, cup: 250, cups: 250, bottle: 500, bottles: 500, mug: 300, mugs: 300 };
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5 };

export function readMl(text, { answering } = {}) {
  const t = String(text || "").toLowerCase();
  const l = t.match(/(\d+(?:[.,]\d+)?)\s*(?:l|litres?|liters?)\b/), ml = t.match(/(\d+)\s*ml\b/);
  if (ml) return Number(ml[1]);
  if (l) return Math.round(num(l[1]) * 1000);
  // "a glass and a bottle" is 750 ml: every amount in the message counts.
  const parts = [...t.matchAll(/(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half)?\s*(?:x\s*)?(glass(?:es)?|cups?|bottles?|mugs?)\b/g)];
  if (parts.length) return Math.round(parts.reduce((sum, g) => sum + (g[1] ? (Number(g[1]) || WORDS[g[1]] || 1) : 1) * PER[g[2]], 0));
  if (answering) { const b = t.match(/^\s*(\d{2,4})\s*$/); if (b) return Number(b[1]); }
  return undefined;
}

export default {
  id: "hydration", domain: "hydration",
  steps: [{ id: "amount", fields: [{
    slot: "ml", type: "number", min: 50, max: 5000, integer: true, hint: "millilitres of water drunk (a glass is 250, a bottle 500, a litre 1000)",
    ask: () => "How much did you drink?", help: () => "Like “2 glasses”, “500 ml” or “1 litre”.", chips: ["1 glass", "2 glasses", "1 bottle (500 ml)", "1 litre"],
    read: (t, { answering }) => readMl(t, { answering }),
    ack: (v) => `${v} ml.`,
  }] }],
  async finish(root) { return { entries: [{ ml: root.ml }], text: "Here's the water I'll add.", confidence: "high" }; },
};
