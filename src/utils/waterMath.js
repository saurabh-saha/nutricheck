// Water maths with no storage in it, so it can be tested on its own.
export const GLASS_ML = 250;
export const WATER_MIN = 1000;
export const WATER_MAX = 5000;
export const WATER_STEP = 250;
export const DEFAULT_WATER_ML = 2000;

const num = (v) => Number(v) || 0;
const snap = (ml) => Math.round(ml / WATER_STEP) * WATER_STEP;
const clamp = (ml) => Math.min(WATER_MAX, Math.max(WATER_MIN, ml));

/** A daily goal from body weight: about 35 ml per kg, in whole glasses (2000 ml when we don't know the weight). */
export const suggestWater = (weightKg) => (num(weightKg) >= 20 ? clamp(snap(num(weightKg) * 35)) : DEFAULT_WATER_ML);

/** The goal to use: the one the person set, else the suggestion for their weight. */
export const waterGoalOf = (profile) => (num(profile?.waterGoal) > 0 ? clamp(snap(num(profile.waterGoal))) : suggestWater(profile?.weight));

/** "750 ml", "1.5 L", "2 L". */
export const fmtWater = (ml) => {
  const v = Math.max(0, Math.round(num(ml)));
  if (v < 1000) return `${v} ml`;
  return `${Math.round(v / 10) / 100} L`;
};

/** The amount still to drink, always in litres from 100 ml up so it reads in the same unit as the tile ("0.5 L", "0.25 L", "1.25 L"); under 100 ml it stays "50 ml" (F-749). */
export const fmtWaterLeft = (ml) => {
  const v = Math.max(0, Math.round(num(ml)));
  return v < 100 ? `${v} ml` : `${Math.round(v / 10) / 100} L`;
};

/** Share of the goal drunk, 0 to 100. */
export const waterPct = (ml, goal) => (num(goal) > 0 ? Math.min(100, Math.round((num(ml) / num(goal)) * 100)) : 0);

/** Adding (or, with a negative amount, taking back) water never goes below zero. */
export const addWater = (ml, amount) => Math.max(0, Math.round(num(ml) + num(amount)));

// How water is added, like food: an amount in a unit. A glass is GLASS_ML.
export const WATER_UNITS = [
  { key: "glass", label: "Glass", ml: GLASS_ML },
  { key: "bottle", label: "Bottle", ml: 500 },
  { key: "litre", label: "Litre", ml: 1000 },
];
export const WATER_AMOUNTS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6];

/** Millilitres in `quantity` of a unit ("glass", "bottle", "litre"). */
export const mlOf = (quantity, unitKey) => Math.round(num(quantity) * (WATER_UNITS.find((u) => u.key === unitKey)?.ml ?? GLASS_ML));

/** The next amount up (dir 1) or down (dir -1) on the list: 1 -> 1.25 -> 1.5 ... */
export const stepAmount = (q, dir) => {
  const i = WATER_AMOUNTS.findIndex((a) => a >= q);
  const idx = i === -1 ? WATER_AMOUNTS.length - 1 : i;
  if (dir > 0) return WATER_AMOUNTS[Math.min(WATER_AMOUNTS.length - 1, WATER_AMOUNTS[idx] > q ? idx : idx + 1)];
  return WATER_AMOUNTS[Math.max(0, idx - 1)];
};

/** "¼", "½", "1¼", "2": amounts as people say them. */
export const fmtAmount = (q) => {
  const whole = Math.floor(q);
  const frac = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[Math.round((q - whole) * 100) / 100] ?? "";
  return whole === 0 && frac ? frac : `${whole}${frac}`;
};

/** Glasses to draw for a goal, each with how full it is (0 to 1) after `ml` drunk. */
export const glassFills = (ml, goal) => {
  const count = Math.max(1, Math.min(16, Math.ceil(num(goal) / GLASS_ML)));
  return Array.from({ length: count }, (_, i) => Math.min(1, Math.max(0, (num(ml) - i * GLASS_ML) / GLASS_ML)));
};

// A day is { ml, logs: [{ id, ml, at }] }: every time water was added, with when (ms since 1970; null = before
// times were kept). `ml` is always the sum of the logs, so anything that only wants the total can read it.
export const emptyDay = () => ({ ml: 0, logs: [] });

const sumLogs = (logs) => logs.reduce((t, l) => t + num(l.ml), 0);
const withLogs = (logs) => ({ ml: sumLogs(logs), logs });

/** Whatever was stored for a day (a plain number from before, or a day object) as a day. */
export function normalizeDay(v) {
  if (v && typeof v === "object" && Array.isArray(v.logs)) {
    const logs = v.logs.filter((l) => l && num(l.ml) > 0).map((l, i) => ({ id: l.id || `l${i}`, ml: Math.round(num(l.ml)), at: l.at ?? null }));
    return withLogs(logs);
  }
  const ml = Math.round(num(typeof v === "object" ? v?.ml : v));
  return ml > 0 ? withLogs([{ id: "before", ml, at: null }]) : emptyDay();
}

/** The day with one more drink in it. */
export const addLog = (day, ml, at = Date.now(), id = `${at}-${Math.random().toString(36).slice(2, 6)}`) =>
  num(ml) > 0 ? withLogs([...normalizeDay(day).logs, { id, ml: Math.round(num(ml)), at }]) : normalizeDay(day);

/** The day without one drink. */
export const removeLog = (day, id) => withLogs(normalizeDay(day).logs.filter((l) => l.id !== id));

/** The day with one drink's amount changed (0 removes it). */
export const editLog = (day, id, ml) =>
  withLogs(normalizeDay(day).logs.map((l) => (l.id === id ? { ...l, ml: Math.round(num(ml)) } : l)).filter((l) => l.ml > 0));

/** "10:32 am" for a logged time, "Earlier" when it wasn't kept. */
export const fmtTime = (at) => (at ? new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "Earlier");
