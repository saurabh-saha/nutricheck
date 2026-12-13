// The row of circles on every goal card (F-735): seven days, or for weight seven weeks. Pure, so the fill maths can be tested.
// A circle is { key, mode, frac, today, letter, label, href, sub?, current? }.
//   mode "empty"  nothing tracked (a plain outline, never red)
//   mode "fill"   partly done: frac (0..1) of the circle is filled from the bottom in the goal's own colour
//   mode "done"   a target goal reached: solid blue with a white tick
//   mode "under"  a limit goal's finished day at or under the limit: the partial fill (how much of the limit was used) with a tick on top
//   mode "over"   a limit broken on a finished day: solid red with "!"
//   mode "rest"   a rest day in the training plan (empty with a tiny dot)
import { historyPath } from "../routes.js";

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const clamp01 = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0);
export const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
export const dayLetter = (date) => LETTERS[new Date(`${date}T12:00:00`).getDay()];
export const longDay = (date) => {
  const d = new Date(`${date}T12:00:00`);
  return `${d.toLocaleDateString("en", { weekday: "long" })} ${d.getDate()} ${d.toLocaleDateString("en", { month: "short" })}`;
};

/**
 * One day against a number. value: a number or null (unknown); partial: an undercount. -> { mode, frac }.
 * goal kind: fills with value/target, done at 100%. limit kind: fills with value/limit; a finished day at or under is done, over is "over";
 * today never finishes: it fills live (a limit today stays neutral until the day ends).
 */
export function fillOf({ kind = "goal", value, target, isToday = false }) {
  if (!(target > 0) || value === null || value === undefined) return { mode: "empty", frac: 0 };
  const v = num(value);
  const frac = clamp01(v / target);
  if (kind === "limit") {
    if (isToday) return { mode: v > 0 ? "fill" : "empty", frac, over: v > target };
    if (v > target) return { mode: "over", frac: 1 };
    // A finished day under the limit is ticked even when some foods had no estimate (an undercount): the CTO wants every kept day ticked.
    return v > 0 ? { mode: "under", frac } : { mode: "empty", frac: 0 };
  }
  if (v >= target) return { mode: "done", frac: 1 };
  return { mode: v > 0 ? "fill" : "empty", frac };
}

/** The words for one circle, for a screen reader: "Monday 7 Dec: 1.5 L of 2.5 L, 60 percent". */
export function circleLabel({ date, kind, value, target, fmt, isToday, mode }) {
  const head = `${longDay(date)}${isToday ? " (today)" : ""}`;
  if (mode === "rest") return `${head}: rest day`;
  if (value === null || value === undefined) return `${head}: nothing tracked`;
  if (kind === "limit") return `${head}: ${fmt(num(value))} of ${fmt(target)}, ${mode === "over" ? "over the limit" : isToday ? "so far today" : "under the limit"}`;
  return `${head}: ${fmt(num(value))} of ${fmt(target)}, ${Math.round(clamp01(num(value) / target) * 100)} percent${isToday ? " so far today" : ""}`;
}

/** The seven days of a daily number goal. days: windowDays() output [{ date, value, today, status }]. ctx: { kind, target, fmt, to, query }. */
export function dayCircles(days, ctx) {
  return days.map((d) => {
    const partial = d.status === "unknown" && d.value !== null && d.value !== undefined;
    const f = fillOf({ kind: ctx.kind, value: d.value, target: ctx.target, isToday: d.today, partial });
    return {
      key: d.date, date: d.date, today: d.today, letter: dayLetter(d.date), ...f,
      href: ctx.to ? `${ctx.to}?day=${d.date}${ctx.query || ""}` : "",
      label: `${circleLabel({ date: d.date, kind: ctx.kind, value: d.value, target: ctx.target, fmt: ctx.fmt, isToday: d.today, mode: f.mode })}. Open that day`,
    };
  });
}

/**
 * Training: each day is planned sets (from the plan's schedule) against sets done. planned: sets planned that day, null when it is not a workout day.
 * done: sets logged (or entries, for a day with only cardio), any: something was logged. A rest day stays empty with a dot; an unplanned day with a log is a tick.
 */
export function trainingCircles(rows, { to }) {
  return rows.map((r) => {
    let mode = "empty", frac = 0;
    if (r.unknown) mode = "empty";
    else if (r.planned > 0) {
      frac = clamp01(r.done / r.planned);
      mode = r.done >= r.planned ? "done" : r.done > 0 ? "fill" : "empty";
    } else if (r.any) { mode = "done"; frac = 1; } else mode = "rest";
    const what = r.unknown ? "nothing tracked" : r.planned > 0 ? `${r.done} of ${r.planned} planned sets` : r.any ? "trained (not in the plan)" : mode === "rest" ? "rest day" : "";
    return { key: r.date, date: r.date, today: r.today, letter: dayLetter(r.date), mode, frac, href: to ? `${to}?day=${r.date}` : "",
      label: `${longDay(r.date)}${r.today ? " (today)" : ""}: ${what}. Open that day` };
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (date) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

/** Weight: the last 7 weeks (Monday to Sunday) ending with this one; a week is ticked when a check-in falls in it. log: { "YYYY-MM-DD": { kg } }. */
export function weekCircles(log, today) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const monday = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7));
  const dates = Object.keys(log || {}).filter((d) => num(log[d]?.kg) > 0).sort();
  return Array.from({ length: 7 }, (_, i) => {
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (6 - i));
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    const s = ymd(start), e = ymd(end);
    const hit = dates.filter((d) => d >= s && d <= e).at(-1) || null;
    const current = i === 6;
    return { key: s, date: s, letter: `W${i + 1}`, sub: short(s), mode: hit ? "done" : "empty", frac: hit ? 1 : 0, today: false, current,
      href: historyPath("weight", hit || s),
      label: `Week ${i + 1}${current ? " (this week)" : ""}, from ${short(s)}: ${hit ? `weighed in on ${short(hit)}` : "no weigh-in"}. Open weight history` };
  });
}

/**
 * Supplements (F-741): like weight, seven weeks (Monday to Sunday, the last one is this week) because supplements are often weekly. Each week is the doses
 * taken over the doses scheduled across every supplement (a daily supplement adds up into the same week): solid blue with a tick when all were taken,
 * a partial fill for some, empty when none were scheduled. rows: [{ start, scheduled, taken, current }] oldest first. Tapping opens Supplements history on the week's first day.
 */
export function supplementWeekCircles(rows) {
  return rows.map((r, i) => {
    const frac = r.scheduled > 0 ? clamp01(r.taken / r.scheduled) : 0;
    const mode = r.scheduled > 0 && r.taken >= r.scheduled ? "done" : r.taken > 0 ? "fill" : "empty";
    const what = r.scheduled > 0 ? `${r.taken} of ${r.scheduled} doses taken` : "nothing scheduled";
    return { key: r.start, date: r.start, letter: `W${i + 1}`, sub: short(r.start), mode, frac, today: false, current: Boolean(r.current),
      href: historyPath("supplements", r.start), label: `Week of ${short(r.start)}${r.current ? " (this week)" : ""}: ${what}. Open supplements history` };
  });
}
