// A simple supplement log: what the person takes, how much per tablet or capsule, and on which days. No dosing advice and no judging a
// dose against the food target: supplements are shown SEPARATELY from food, and the schedule is whatever the person set. Pure.

export const IU_PER_UG = 40; // vitamin D: 1 µg = 40 IU

// nutrient -> label, the units a dose can be entered in, the base unit for conversions, and the tile it shows on.
export const NUTRIENTS = {
  vitaminD: { label: "Vitamin D", units: ["IU", "µg"], base: "µg", tile: "vitaminD" },
  omega3: { label: "Omega-3 (EPA+DHA)", units: ["mg", "g"], base: "mg", tile: "omega3" },
  b12: { label: "Vitamin B12", units: ["µg", "mg"], base: "µg", tile: "vitaminB12" },
  iron: { label: "Iron", units: ["mg"], base: "mg", tile: "iron" },
  calcium: { label: "Calcium", units: ["mg", "g"], base: "mg", tile: "calcium" },
  magnesium: { label: "Magnesium", units: ["mg", "g"], base: "mg", tile: "magnesium" },
  zinc: { label: "Zinc", units: ["mg"], base: "mg", tile: "zinc" },
  vitaminC: { label: "Vitamin C", units: ["mg", "g"], base: "mg", tile: "vitaminC" },
};
export const NUTRIENT_KEYS = Object.keys(NUTRIENTS);
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const NEUTRAL_NOTE = "Follow the dose your doctor or the label gives you.";

// How many base units one of each unit is (vitamin D: base µg, so 1 IU = 0.025 µg).
const TO_BASE = { vitaminD: { IU: 1 / IU_PER_UG, "µg": 1 }, omega3: { mg: 1, g: 1000 }, b12: { "µg": 1, mg: 1000 }, iron: { mg: 1 }, calcium: { mg: 1, g: 1000 }, magnesium: { mg: 1, g: 1000 }, zinc: { mg: 1 }, vitaminC: { mg: 1, g: 1000 } };

/** Convert a dose between the units a nutrient allows (vitamin D: 1 µg = 40 IU). null when the unit is not allowed for it. */
export function convertDose(amount, from, to, nutrient) {
  const t = TO_BASE[nutrient];
  const n = Number(amount);
  if (!t || !(from in t) || !(to in t) || !Number.isFinite(n)) return null;
  return Math.round(((n * t[from]) / t[to]) * 1000) / 1000;
}

export const fmtAmount = (n) => (Math.round(n * 100) / 100).toLocaleString();

// ---- Schedules ---------------------------------------------------------------------------------------------------------------------
const isDay = (d) => Number.isInteger(d) && d >= 0 && d <= 6;

/** The weekday (0 = Sunday) of a "YYYY-MM-DD" date, in local time. */
export const weekdayOf = (date) => new Date(`${date}T00:00:00`).getDay();

/** { type: "daily" } | { type: "weekly", days: [d] } | { type: "custom", days: [d, …] } -> a clean schedule, or null. */
export function cleanSchedule(s) {
  if (s?.type === "daily") return { type: "daily" };
  const days = [...new Set((Array.isArray(s?.days) ? s.days : []).filter(isDay))].sort((a, b) => a - b);
  if (s?.type === "weekly" && days.length >= 1) return { type: "weekly", days: [days[0]] };
  if (s?.type === "custom" && days.length >= 1) return { type: "custom", days };
  return null;
}
export const dosesPerWeek = (sch) => (sch.type === "daily" ? 7 : sch.days.length);
export const scheduleLabel = (sch) => (sch.type === "daily" ? "daily" : sch.type === "weekly" ? `weekly on ${WEEKDAYS[sch.days[0]]}` : sch.days.map((d) => WEEKDAYS[d]).join(", "));
/** Is a dose scheduled on this date? */
export const isDue = (supp, date) => supp.schedule.type === "daily" || supp.schedule.days.includes(weekdayOf(date));
export const takenOn = (supp, date) => Boolean(supp.taken?.[date]);
/** The time of day a dose was ticked ("08:15"), or null (older ticks have no time). */
export const takenAt = (supp, date) => (typeof supp.taken?.[date] === "string" ? supp.taken[date] : null);
/** Due today and not ticked yet: the gentle prompt. */
export const needsTick = (supp, date) => isDue(supp, date) && !takenOn(supp, date);

/** The taken map after ticking or unticking a date; only the last `keep` days are kept so the document stays small. */
export function withTaken(taken, date, value, keep = 120) {
  const next = { ...(taken || {}) };
  if (value) next[date] = value === true ? true : /^\d{2}:\d{2}$/.test(String(value)) ? String(value) : true; // true, or the time of day it was ticked ("08:15")
  else delete next[date];
  const dates = Object.keys(next).sort();
  for (const d of dates.slice(0, Math.max(0, dates.length - keep))) delete next[d];
  return next;
}

/** A supplement as it is stored, or null when something is missing or not allowed. */
export function cleanSupplement(raw) {
  const nutrient = raw?.nutrient;
  const info = NUTRIENTS[nutrient];
  const name = String(raw?.name ?? "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  const amount = Number(raw?.dose?.amount);
  const unit = raw?.dose?.unit;
  const schedule = cleanSchedule(raw?.schedule);
  if (!info || !name || !(amount > 0) || amount > 10_000_000 || !info.units.includes(unit) || !schedule) return null;
  return { name, nutrient, dose: { amount, unit }, schedule, taken: raw?.taken && typeof raw.taken === "object" ? Object.fromEntries(Object.entries(raw.taken).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && (v === true || (typeof v === "string" && /^\d{2}:\d{2}$/.test(v))))) : {}, createdAt: Number(raw?.createdAt) || Date.now(),
    ...(typeof raw?.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) ? { time: raw.time } : {}), // optional time of day ("08:00"), a label for the person
    emailReminder: raw?.emailReminder === true }; // opt in, off by default: "Email me on due days" (sending is behind a server flag, off)
}

/** The average per day over a week, in the supplement's own unit: secondary, muted information only, never a comparison. */
export const averagePerDay = (supp) => Math.round(((supp.dose.amount * dosesPerWeek(supp.schedule)) / 7) * 100) / 100;

/** The name as typed, trimmed, with its first letter in capitals ("vit d" shows as "Vit d"). */
export const titleName = (name) => { const n = String(name ?? "").trim().replace(/\s+/g, " "); return n ? n[0].toUpperCase() + n.slice(1) : ""; };

/** "Vit D sachet 60,000 IU weekly on Mon, taken Mon ✓" / "…, due today" (the name as the person typed it, capitalised). */
export function supplementLine(supp, date) {
  const base = `${titleName(supp.name) || NUTRIENTS[supp.nutrient].label} ${fmtAmount(supp.dose.amount)} ${supp.dose.unit} ${scheduleLabel(supp.schedule)}`;
  if (takenOn(supp, date)) return `${base}, taken ${WEEKDAYS[weekdayOf(date)]} ✓`;
  return isDue(supp, date) ? `${base}, due today` : base;
}

/** The supplements that go with a tile (by the tile's id). */
export const forTile = (supplements, tileId) => (supplements || []).filter((s) => NUTRIENTS[s.nutrient]?.tile === tileId);
