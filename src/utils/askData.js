// "Ask about your data": a short, plain summary of the last two weeks, sent with the question.
// Pure (no network, no storage), so it is easy to test. The server re-checks every value (netlify/lib/ask.mjs).
const pad = (n) => String(n).padStart(2, "0");
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round = (v) => Math.round(num(v));
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const ASK_DAYS = 14;

const foodLine = (e) => {
  const n = e?.nutrition || {};
  return `${e?.meal || "meal"}: ${e?.dish || "food"} (${round(n.calories)} kcal, protein ${round(n.protein)} g, carbs ${round(n.carbs)} g, fat ${round(n.fat)} g)`;
};

const exerciseLine = (e) => {
  const a = e?.amount || {};
  const how = Array.isArray(a.sets) ? `${a.sets.length} sets` : num(a.minutes) ? `${round(a.minutes)} min` : num(a.km) ? `${num(a.km)} km` : num(a.steps) ? `${round(a.steps)} steps` : "";
  return `${e?.name || "exercise"}${how ? `, ${how}` : ""}${num(e?.calories) ? `, ${round(e.calories)} kcal burned` : ""}`;
};

/**
 * -> { today, days: [{ date, weekday, foods, kcal, protein, carbs, fat, waterMl, exercises, meditationMin }], weight, targets }
 * Only days with something logged are listed; the question tells the AI that a day not listed had nothing logged.
 */
export function buildAskContext({ entries = [], water = {}, exercises = [], meditation = {}, weight = {}, targets = null, planned = null, week = [], fullPlan = [], planAnswers = null, usual = [], now = new Date(), days = ASK_DAYS } = {}) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
    const date = key(d);
    const foods = entries.filter((e) => e?.date === date).sort((a, b) => num(a.createdAt) - num(b.createdAt));
    const ex = exercises.filter((e) => e?.date === date);
    const waterMl = round(water?.[date]?.ml);
    const meditationMin = round(meditation?.[date]?.minutes);
    if (!foods.length && !ex.length && !waterMl && !meditationMin) continue;
    const sum = (k) => round(foods.reduce((s, e) => s + num(e?.nutrition?.[k]), 0));
    out.push({
      date, weekday: WEEKDAYS[d.getDay()], foods: foods.map(foodLine),
      kcal: sum("calories"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat"),
      waterMl, exercises: ex.map(exerciseLine), meditationMin,
    });
  }
  const tgt = targets ? Object.fromEntries(["calories", "protein", "carbs", "fat", "fiber"].map((k) => [k, round(targets[k])])) : null;
  // What is still left of today's targets, so "what should I eat for dinner?" can be answered to fit.
  const eatenToday = entries.filter((e) => e?.date === key(now));
  const left = tgt ? Object.fromEntries(Object.entries(tgt).map(([k, v]) => [k, Math.max(0, v - round(eatenToday.reduce((s, e) => s + num(e?.nutrition?.[k === "calories" ? "calories" : k]), 0)))])) : null;
  const kg = (v) => (typeof v === "number" ? v : num(v?.kg ?? v?.weight));
  const weights = Object.entries(weight || {}).map(([date, v]) => ({ date, kg: kg(v) })).filter((w) => w.kg > 0).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return { today: key(now), weekday: WEEKDAYS[now.getDay()], days: out, weight: weights, planned: planned || null, week, fullPlan, planAnswers, targets: tgt, left, usual: usual.slice(0, 6) };
}

export const ASK_EXAMPLES = ["What did I eat yesterday?", "How much water did I drink this week?", "When did I last work out?", "What is my average protein?"];

/** The day a chat "log it" request is for: day 0 = today, 1 = yesterday (local date). */
export const logDay = (day, now = new Date()) => key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (Number(day) === 1 ? 1 : 0), 12));
