// Goal tracker (Home): turns what the person set out to do, and what they logged, into a short list of goal cards:
// one plain sentence, a state and a small visual each. Pure (no storage, no React) so the maths can be tested.
//
// STATES (one per goal):
//   done        the goal itself is reached (goal weight, a lab result in range, this week's sessions all done)
//   onTrack     doing what was set out to do (see RULES below)
//   almost      close and still easy to recover ("Almost there"); never a red alert, never on the Home deck (F-723)
//   slipping    clearly behind or moving the wrong way: this is what needs attention
//   notStarted  a goal the person has, with nothing logged yet (or none this week)
//   waiting     too little data to say (fewer than 2 finished days, a single lab report, no starting weight)
//
// RULES (F-722 + F-723, CTO decision after S01 close; F-723 wins where they differ). One table, used by the maths and the card reasons. The "What do
// these mean?" sheet that once showed it was removed by the CTO after release (F-734); the table stays written here and in qa/sprints/S01/fixes-signed-in.md:
//   ONE window for every daily goal (F-763, CTO: "always last 7 days"): today and the 6 days before; today counts once it is met or a limit is broken. `win` = the
//       finished days with data (plus today while it is still open once a full week is finished). On track = ceil(0.7 win) days (5 of 7), almost = ceil(0.5 win)
//       (4 of 7), slipping below (3 or fewer of 7). With less data the same shares scale ("at least 3 of your first 4 days").
//   Target goals (water, omega-3, minutes: "reach X"): days reached, by the rule above.
//   Limit goals (calories, saturated fat, sugar: "under X"): the same day count (F-764, CTO: "5 of 7 days fine = on track, no average"; this REPLACES the F-722/F-723
//       average condition and the 10%-over rule). A day is fine at or under the limit; today counts as fine once something is logged and it is still at or under the limit.
//   Weekly count (training, F-761): judged on the ROLLING last 7 days (today and the 6 before) against T sessions a week: on track >= ceil(0.7 T)
//       (4 a week: 3 or more), almost >= ceil(0.5 T) (4 a week: 2), slipping below. Never Not started once any session was logged; with none ever, a
//       plan under 7 days old is Not started, an older one Slipping. No nudge. The card and its 7 circles judge the same days.
//   Supplements: the target bands on ticked scheduled doses (worst supplement wins). Waiting only with no finished dose (F-729). One dose taken on
//       time is on track (F-725); one missed dose alone is Almost, never Slipping.
//   Weight and lab results: unchanged (weight more than 0.3 kg the wrong way = slipping; a lab trend better / worse).
//   Every daily goal is judged from its first finished day (F-729, CTO decision after S01 close, reverses the 3-day wait of F-714). With exactly ONE
//   finished day a missed day is Almost, never Slipping (one bad day is not an alarm); a met day is On track. Waiting is only for "nothing finished yet".
// Today never counts against a daily goal: it is not over yet. It only counts once it is met (or a limit is broken).
//
// GOAL KINDS for a daily number: "goal" (reach it: water, minutes, omega-3) and "limit" (stay at or under it: calories, sugar, saturated fat).
// A limit is met at or under the number, missed only when over it; there is no lower bound (F-714, CTO decision after S01 close: "just track when
// max breaches"). A day with no number is unknown, never 0, for limits.
// CARD TEXT (F-715): each card has a short `title` (the goal in a few words: "Under 1,606 kcal a day") and a short `result` ("5 of 7 days"); the
// area name is the card's header label, so it is not repeated. `sentence` keeps the full plain sentence for screen readers (aria-label). `nudge`
// is "" unless it adds an action or a new fact ("Log 1 more day to see how you are doing"): it never repeats the numbers.
import { dayExtra } from "./nutrientExtras.js";
import { fmtWater } from "./waterMath.js";
import { fmtMinutes } from "./meditationMath.js";
import { ROUTES, UPDATE_WEIGHT_PATH, GOAL_WEIGHT_PATH } from "../routes.js";
import { sinceText, lockInfo } from "./weightLog.js";
import { adherence, dueCount, titleName, createdDate, doseTaken } from "./health/supplementTracker.js";
import { isDue, takenOn } from "./health/supplements.js";
import { dayCircles, trainingCircles, supplementWeekCircles, weekCircles } from "./goalCircles.js";

export const WINDOW = 7;
export const ON_TRACK_RATE = 0.7; // share of finished days that must be met
export const RULES = {
  target: { onTrack: 0.7, almost: 0.5 }, // share of logged days reached
  limit: { underOnTrack: 0.5, overMargin: 0.1, underSlipping: 1 / 3 }, // share of days under; how far over the limit the average may be and still be "almost"
};
export const DUE_DAYS = 7; // a weight check-in is due after this many days (almost), overdue after OVERDUE_DAYS (slipping)
export const OVERDUE_DAYS = 14;
export const WRONG_WAY_KG = 0.3; // weight further from the goal than this since the start counts as slipping
export const STALE_WEIGH_DAYS = 14; // a weight not updated for this many days is "stale": Home offers an Update weight link

/** Is the weight out of date? daysAgo: whole days since it was last updated, or null when unknown (never stale: nothing to say). */
export const isWeightStale = (daysAgo, threshold = STALE_WEIGH_DAYS) => Number.isFinite(daysAgo) && daysAgo !== null && daysAgo >= threshold;

/** "3 weeks ago", "20 days ago": days up to 13 stay days, then whole weeks (a month or more is still counted in weeks up to 8, then months). */
export function agoWords(days) {
  const d = Math.max(0, Math.floor(Number(days) || 0));
  if (d < 14) return d === 1 ? "1 day ago" : `${d} days ago`;
  if (d < 60) return `${Math.floor(d / 7)} weeks ago`;
  return `${Math.floor(d / 30)} months ago`;
}
export const STATE_RANK = { slipping: 0, almost: 1, notStarted: 2, waiting: 3, onTrack: 4, done: 5 };
export const STATE_LABEL = { done: "Done", onTrack: "On track", almost: "Almost", slipping: "Slipping", notStarted: "Not started", waiting: "Waiting for data" };

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r1 = (n) => Math.round(n * 10) / 10;
const kg = (n) => `${r1(Math.abs(n))} kg`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = (date) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The last `n` dates ending `today`, oldest first. */
export const lastDates = (today, n = WINDOW) =>
  Array.from({ length: n }, (_, i) => ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i))));

/**
 * One day against a goal: THE one status the tally and the circles both come from (F-765). value: a number, or null when unknown. partial: the number is an undercount (some foods have no
 * estimate): for a LIMIT it counts on what is known (over stays over, under is fine); for a TARGET it stays unknown below the target (a lower bound can still be short).
 * -> "met" | "missed" | "pending" (today, not decided yet) | "unknown".
 */
export function dayStatus({ kind, value, target, isToday = false, partial = false }) {
  if (!(target > 0)) return "unknown";
  if (value === null || value === undefined) return "unknown";
  const v = num(value);
  if (kind === "limit") {
    if (v > target) return "missed";
    return isToday ? "pending" : "met"; // F-765: a day with some foods missing an estimate counts on what is known (the circles tick it too); already over stays over
  }
  if (v >= target) return "met"; // goal
  if (partial) return "unknown";
  return isToday ? "pending" : "missed";
}

/** The seven days for a daily goal: [{ date, value, status, today }]. valueOf(date) -> { value, partial } | number | null. */
export function windowDays({ today, kind, target, valueOf, n = WINDOW }) {
  const todayKey = ymd(today);
  return lastDates(today, n).map((date) => {
    const raw = valueOf(date);
    const value = raw && typeof raw === "object" ? raw.value : raw;
    const partial = Boolean(raw && typeof raw === "object" && raw.partial);
    return { date, value, today: date === todayKey, status: dayStatus({ kind, value, target, isToday: date === todayKey, partial }) };
  });
}

export const tally = (days) => {
  const c = { met: 0, missed: 0, pending: 0, unknown: 0 };
  days.forEach((d) => { c[d.status] += 1; });
  return { ...c, considered: c.met + c.missed };
};

/**
 * The state of a daily goal from its seven days. `active` = anything at all was logged in the window.
 * No finished day yet: waiting (or not started when nothing was logged). From one finished day on the bands apply; one day alone never reads slipping (F-729).
 */
/** How many of `judged` days the on-track rule needs (F-747): ceil(judged x rate), e.g. 70% of 6 days = 5. Shown as "on track needs 5 of 6". */
export const needCount = (judged, rate) => Math.ceil(judged * rate - 1e-9);

export function windowState(days, active = days.some((d) => num(d.value) > 0), kind = "goal") { // no target any more: the rule is the day count only, no average (F-764)
  const t = tally(days);
  // F-763/F-764 (CTO: "5 of 7 days fine = on track, no average"): ONE rule for target and limit goals, purely the count of fine days in the rolling last 7 days (today and the 6 before).
  // A fine day is a goal reached / a limit kept (at or under it). Today counts as fine for a limit once something is logged and it is still at or under the limit (it turns not fine
  // the moment it goes over); a target goal's today counts only once reached; an empty or unknown day is neither fine nor over. `win` = the days that count, plus today (still open) once
  // six days are finished. On track needs ceil(0.7 win) fine days (5 of 7), almost ceil(0.5 win) (4 of 7), fewer is slipping; with less data the same shares scale.
  const eff = days.map((d) => (kind === "limit" && d.today && d.status === "pending" && num(d.value) > 0 ? { ...d, status: "met" } : d));
  const fin = eff.filter((d) => d.status === "met" || d.status === "missed");
  const todayCounted = fin.some((d) => d.today);
  const win = fin.length + (fin.length >= 6 && !todayCounted && days.at(-1)?.today ? 1 : 0);
  const needed = needCount(win, RULES.target.onTrack), neededAlmost = needCount(win, RULES.target.almost);
  const good = fin.filter((d) => d.status === "met").length;
  const pastFin = fin.filter((d) => !d.today);
  const avgVal = pastFin.length ? pastFin.reduce((sum, d) => sum + num(d.value), 0) / pastFin.length : 0;
  const ext = { ...t, judged: fin.length, win, needed, neededAlmost, ...(kind === "limit" ? { under: good, avgVal } : { met: good, judged: t.considered }) };
  if (!active) return { state: "notStarted", ...ext };
  if (fin.length < 1) return { state: "waiting", ...ext };
  const state = good >= needed ? "onTrack" : good >= neededAlmost ? "almost" : "slipping";
  return { state: fin.length === 1 && state === "slipping" ? "almost" : state, ...ext };
}

/** "twice", "once", "3 times" for the training sentence. */
export const timesWord = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
/** The plain sentence under a daily goal (F-763): the same numbers the state came from. Waiting and not started say to start logging. */
export function dailyEvidence(kind, t, state) {
  if (state === "notStarted" || state === "waiting" || t.judged < 1) return "Start logging to get a score for this goal.";
  const span = "the last 7 days"; // always 7: days with no data are simply not counted (F-763)
  if (kind === "limit") return `You stayed under the limit on ${t.under} of ${span}. To be on track, at least ${t.needed}.`;
  return `You did this on ${t.met} of ${span}. To be on track, do it on at least ${t.needed}.`;
}

/** Days in a row met, counting back from today (today not met yet does not break it). valueOf(date) as in windowDays. */
export function streakOf({ today, kind = "goal", target, valueOf, max = 60 }) {
  let n = 0;
  for (let i = 0; i < max; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const raw = valueOf(ymd(d));
    const s = dayStatus({ kind, value: raw && typeof raw === "object" ? raw.value : raw, partial: raw?.partial, target, isToday: false });
    if (s === "met") n += 1;
    else if (i === 0) continue; // today not done yet
    else break;
  }
  return n;
}

/**
 * The week dots. F-720: each day also knows where it opens (`href`: the area page on THAT day, ?day= as F-712) and how a screen reader hears it
 * ("Wednesday 9 Dec: 1,850 kcal, over the limit. Open that day"). Dates are the same local-day keys the dots are built from.
 * ctx: { to (page), query (extra params), fmt (value -> text), kind, label }. No ctx: plain dots.
 */
export function dayLabel(date) {
  const d = new Date(`${date}T12:00:00`);
  return `${d.toLocaleDateString("en", { weekday: "long" })} ${d.getDate()} ${d.toLocaleDateString("en", { month: "short" })}`;
}
const STATUS_WORDS = {
  limit: { met: "within the limit", missed: "over the limit", pending: "today, not finished", unknown: "no data" },
  goal: { met: "goal met", missed: "goal not reached", pending: "today, not finished", unknown: "no data" },
};
const dotsVisual = (days, ctx) => ({
  type: "dots",
  days: days.map((d) => {
    const dot = { date: d.date, status: d.status, today: d.today };
    if (!ctx) return dot;
    const has = d.value !== null && d.value !== undefined;
    const word = d.status === "unknown" && !has ? "nothing logged" : STATUS_WORDS[ctx.kind][d.status];
    dot.href = `${ctx.to}?day=${d.date}${ctx.query || ""}`;
    dot.label = `${dayLabel(d.date)}: ${has ? `${ctx.fmt(num(d.value))}, ` : ""}${word}. Open that day`;
    return dot;
  }),
});

// Severity for ordering inside a state: more finished days missed = worse.
const missShare = (t) => (t.considered ? t.missed / t.considered : 0);

/**
 * F-719: the average of the daily value over the days the dots cover. Only finished days that have data count (today is still open, a day with no
 * data is unknown, an undercount is unknown: the same days the dots call met or missed). Water counts a day with nothing logged as 0 only after the
 * first log (valueSinceFirst), exactly as its dots do. Fewer than 2 such days: no average. -> { value, n } | null
 */
export function averageOf(days) {
  const used = days.filter((d) => !d.today && d.status !== "unknown" && d.value !== null && d.value !== undefined);
  if (used.length < MIN_AVG_DAYS) return null;
  return { value: used.reduce((t, d) => t + num(d.value), 0) / used.length, n: used.length };
}
export const MIN_AVG_DAYS = 2;
const pctOf = (v, target) => `${Math.round((v / target) * 100)}%`;

function dailyCard({ id, area, label, kind, target, valueOf, today, route, logTo, words, active, title, result, fmtAvg, dayTo, dayQuery, goalLine, fmtDay }) {
  const days = windowDays({ today, kind, target, valueOf });
  const t = windowState(days, active, kind, target);
  const streak = kind === "goal" ? streakOf({ today, kind, target, valueOf }) : 0;
  const todayDay = days.at(-1);
  const sentence = words({ days, t, today: todayDay, streak });
  let nudge = "";
  if (t.state === "notStarted") nudge = "Log today to start this goal";
  else if (t.state === "waiting") nudge = "Today counts tomorrow";
  // slipping, almost and on track have no nudge: the title, the result and the dots show it; the one-line REASON says why the chip is not green
  const a = fmtAvg ? averageOf(days) : null;
  let reason = "";
  if (t.state === "almost" || t.state === "slipping") {
    reason = dailyEvidence(kind, t, t.state);
  }
  const avgText = a ? fmtAvg(a.value) : "";
  const avg = a ? { text: avgText, n: a.n, detail: `Average ${avgText}, ${pctOf(a.value, target)} of your ${fmtAvg(target)} ${kind === "limit" ? "limit" : "goal"}` } : null;
  const evidence = dailyEvidence(kind, t, t.state);
  const rowCount = `${t.state === "notStarted" || t.state === "waiting" ? 0 : kind === "limit" ? t.under : t.met}/7`; // always out of 7: days with no data are simply not counted (F-763)
  return { id, area, label, state: t.state, reason, evidence, rowCount, avg, resultAvg: avg ? (result?.({ days, t, today: todayDay, streak, avg: avgText }) || "") : "", avgAria: avg ? `, average ${avgText} over ${a.n} ${a.n === 1 ? "day" : "days"} with data` : "", sentence, title: title?.({ days, t, today: todayDay, streak }) || sentence, result: result?.({ days, t, today: todayDay, streak }) || "", nudge, goalLine: goalLine || title?.({ days, t, today: todayDay, streak }) || "", circles: { type: "days", items: dayCircles(days, { kind, target, fmt: fmtDay || fmtAvg || ((v) => String(Math.round(v))), to: dayTo, query: dayQuery }) }, visual: dotsVisual(days, dayTo && fmtAvg ? { to: dayTo, query: dayQuery, fmt: fmtAvg, kind } : null), route, logTo, severity: missShare(t), streak };
}

/** Weight: where the person started, where they are, where they want to be (works going down or up). */
function weightCardInner({ weight, goalWeight, startWeight, updatedDaysAgo = null, lastDate = null, log = [], today = new Date(), locked = false, nextText = "", route = GOAL_WEIGHT_PATH, logTo = UPDATE_WEIGHT_PATH }) {
  const now = num(weight), goal = num(goalWeight);
  if (!(goal > 0)) return null;
  const title = `Goal ${r1(goal)} kg`;
  const logMap = Object.fromEntries((log || []).map((r) => [r.date, { kg: r.kg }]));
  const base0 = { id: "weight", area: "weight", label: "Weight", route, logTo, goalLine: title, circles: { type: "weeks", items: weekCircles(logMap, today) } };
  // No weigh-in at all: not started (F-726).
  if (!(now > 0)) return { ...base0, title, result: "No weigh-in yet", state: "notStarted", sentence: `${title}: no weigh-in yet`, nudge: "", action: { to: UPDATE_WEIGHT_PATH, label: "Add your first weigh-in" }, cta: { label: "Update weight", disabled: false, reason: "", fixDate: null }, visual: { type: "bar", from: "", to: `${r1(goal)} kg`, now: "", pos: 0 }, severity: 0 };
  const hasStart = num(startWeight) > 0;
  const start = hasStart ? num(startWeight) : now;
  const span = Math.abs(start - goal);
  const left = Math.abs(now - goal);
  const toward = goal < start ? 1 : -1; // +1 when the goal is below the start
  const moved = (start - now) * toward; // kg closer (negative: further away)
  const reached = toward === 1 ? now <= goal : now >= goal;
  if (!hasStart && Math.abs(now - goal) < 0.05) return null; // a goal equal to your weight: nothing to track
  // The weight goal expects one check-in a week (F-726): past 7 days it is due (almost), past 14 overdue (slipping). Never "waiting" once a weigh-in exists.
  const d = Number.isFinite(updatedDaysAgo) && updatedDaysAgo !== null ? updatedDaysAgo : 0;
  const due = d > DUE_DAYS, overdue = d > OVERDUE_DAYS;
  // F-730: one clear button on the Goals card ("Update weight"), disabled with the reason until a week after the last check-in. Home keeps a small link when due.
  const ctaLabel = overdue ? "Update weight, check-in overdue" : "Update weight";
  const cta = { label: ctaLabel, disabled: Boolean(locked), reason: locked ? `Next check-in on ${nextText}` : "", fixDate: lastDate };
  const action = due && !locked ? { to: UPDATE_WEIGHT_PATH, label: ctaLabel } : null;
  const base = { ...base0, action, cta };
  const pct = span > 0 ? Math.max(0, Math.min(1, moved / span)) : reached ? 1 : 0;
  const visual = { type: "bar", from: hasStart ? `${r1(start)} kg` : "", to: `${r1(goal)} kg`, now: `${r1(now)} kg`, pos: reached ? 1 : pct };
  const points = (log || []).map((r) => ({ date: r.date, kg: r.kg }));
  const chart = points.length ? { points, goal: r1(goal), start: hasStart ? r1(start) : null } : null;
  const when = lastDate ? ` on ${dayMonth(lastDate)}` : " now";
  const since = `${sinceText(d)} since your last weigh-in`;
  const common = { ...base, title, visual, chart };
  if (reached) return { ...common, result: `Reached, ${r1(now)} kg${when}`, state: "done", sentence: `${title} reached. You are at ${r1(now)} kg`, nudge: "Nicely done. Set a new goal when you are ready", severity: 0 };
  const result = `${r1(now)} kg${when}, ${kg(left)} to go`;
  const sentence = `${title}: you are ${r1(now)} kg${lastDate ? ` (weighed ${dayMonth(lastDate)})` : ""}, ${kg(left)} to go`;
  if (moved < -WRONG_WAY_KG) return { ...common, result, state: "slipping", sentence, reason: `${kg(moved)} further from the goal than when you started`, nudge: "", severity: 1 };
  if (overdue) return { ...common, result, state: "slipping", sentence, reason: `Check-in overdue: ${since}`, nudge: "", severity: 0.5 };
  if (due) return { ...common, result, state: "almost", sentence, reason: `Weekly check-in is due: ${since}`, nudge: "", severity: 0.1 };
  return { ...common, result, state: "onTrack", sentence, reason: "", nudge: locked ? "Keep it up" : "Time for your weekly check-in", severity: 0 };
}

/** Weight with its evidence line (F-747): the weekly check-in, from the same days-since figure that sets the state. */
export function weightCard(args) {
  const c = weightCardInner(args);
  if (!c) return c;
  const d = Number.isFinite(args.updatedDaysAgo) && args.updatedDaysAgo !== null ? args.updatedDaysAgo : null;
  const evidence = !(num(args.weight) > 0) ? "Start logging to get a score for this goal." : d === null ? "You weighed in." : d <= DUE_DAYS ? "You weighed in this week." : "Weigh in this week to stay on track.";
  return { ...c, evidence, rowCount: !(num(args.weight) > 0) ? "" : d !== null && d > DUE_DAYS ? "due" : "weighed in" };
}

/**
 * Training (F-761, CTO rule: "training on the last 7 days"): the sessions (days with a workout) in the ROLLING last 7 days, today and the 6 before, `last7`, against the plan's
 * days a week T. on track = last7 >= ceil(0.7 T) (4 a week: 3; 3: 3; 2: 2; 5: 4), almost = last7 >= ceil(0.5 T) (4: 2; 3: 2; 5: 3), else slipping (4 a week: 0 or 1).
 * Never Not started once a session was ever logged (`ever`); with none ever, a plan younger than 7 days (or of unknown age) is Not started and an older plan is Slipping.
 * No "waiting" state and no nudge. The card and its seven circles now judge the same 7 days. `planAgeDays`: days since the plan was saved, null when unknown.
 */
export function trainingCard({ perWeek, last7, ever, planAgeDays = null, today, dayRows = null, route = ROUTES.bodyGoals, logTo = ROUTES.body }) {
  const n = Math.round(num(perWeek));
  if (n <= 0) return null;
  const done = Math.max(0, Math.round(num(last7)));
  const needOn = Math.ceil(0.7 * n), needAlmost = Math.ceil(0.5 * n);
  const sawAny = ever === undefined || ever === null ? done > 0 : Boolean(ever) || done > 0;
  let state = done >= needOn ? "onTrack" : done >= needAlmost ? "almost" : "slipping";
  if (!sawAny) state = planAgeDays !== null && planAgeDays >= 7 ? "slipping" : "notStarted";
  const evidence = `${done === 0 ? "You have not trained" : `You trained ${timesWord(done)}`} in the last 7 days. To be on track, train at least ${timesWord(needOn)}.`;
  const nudge = "";
  const expected = needOn;
  return { id: "training", area: "body", label: "Training", evidence, rowCount: `${done}/${n} ${n === 1 ? "session" : "sessions"}`, state, title: `${plural(n, "session")} a week`, goalLine: `${plural(n, "session")} a week`, circles: { type: "days", items: trainingCircles(dayRows || lastDates(today).map((date) => ({ date, today: date === ymd(today), unknown: true })), { to: ROUTES.body }) }, result: `${done} in the last 7 days`, sentence: `${plural(done, "session")} in the last 7 days, ${plural(n, "session")} a week planned`, nudge, visual: { type: "steps", total: n, done: Math.min(done, n), expected }, route, logTo, severity: state === "slipping" ? (needOn - done) / n + 0.01 : state === "almost" ? 0.005 : 0 };
}

/** One lab result goal (the furthest from its goal), from goalRows(); null with no goals. rows: [{ key, marker, goal, progress, gap }]. */
export function healthCard(rows, { route = ROUTES.healthGoals, logTo = ROUTES.health } = {}) {
  const list = (rows || []).filter((r) => r.progress && Number.isFinite(r.goal));
  if (!list.length) return null;
  const open = list.filter((r) => !r.progress.reached).sort((a, b) => b.gap - a.gap);
  const pick = open[0] || list[0];
  const p = pick.progress, name = pick.marker?.name || "Result", unit = pick.marker?.unit ? ` ${pick.marker.unit}` : "";
  const word = p.dir === "down" ? "under" : "over";
  const more = open.length > 1 ? `${open.length - 1} more result goal${open.length > 2 ? "s" : ""}` : "";
  const visual = { type: "bar", from: `${r1(p.baseline)}`, to: `${r1(p.goal)}`, now: `${r1(p.latest)}`, pos: Math.max(0, Math.min(1, p.pct / 100)) };
  const evidence = `Latest ${r1(p.latest)}${unit}, goal ${word} ${r1(p.goal)}${p.reached ? "" : p.reports < 2 ? " · needs a second report" : ` · trend ${p.trend === "better" ? "better" : p.trend === "worse" ? "worse" : "the same"}`}`;
  const base = { id: "health", area: "health", label: name, evidence, route, logTo, visual, goalLine: `Goal ${word} ${r1(p.goal)}${unit}`, title: `${r1(p.latest)}${unit} now`, result: p.reached ? "At your goal" : `Goal ${word} ${r1(p.goal)}` };
  if (p.reached) return { ...base, state: "done", sentence: `${name}: ${r1(p.latest)}${unit}, you are at your goal (${word} ${r1(p.goal)})`, nudge: "Keep your next report date", severity: 0 };
  const sentence = `${name}: ${r1(p.latest)}${unit} now, goal ${word} ${r1(p.goal)}`;
  if (p.reports < 2) return { ...base, state: "waiting", sentence, nudge: `A second report shows how it moves${more ? ` · ${more}` : ""}`, severity: 0 };
  if (p.trend === "better") return { ...base, state: "onTrack", sentence, nudge: more, severity: 0 };
  if (p.trend === "worse") return { ...base, state: "slipping", sentence, nudge: more, severity: 1 };
  return { ...base, state: "waiting", sentence, nudge: `Same as the last report${more ? ` · ${more}` : ""}`, severity: 0 };
}

/**
 * The Supplements goal: how the person's scheduled supplements went over the last four weeks ("Vitamin D: taken on time 3 of 4 weeks").
 * on track = at least 70% of finished scheduled doses ticked, slipping = below that, waiting = fewer than 2 finished doses. Plain wording, no advice.
 * Null with no supplement. supps: the supplement list (with `taken`), today: a Date.
 */
/** Per week of the last seven (Monday to Sunday, this week last): doses scheduled (up to today) and taken across the supplements. */
export function supplementWeekRows(list, today) {
  const todayKey = ymd(today);
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (6 - i));
    let scheduled = 0, taken = 0;
    for (let k = 0; k < 7; k += 1) {
      const date = ymd(new Date(start.getFullYear(), start.getMonth(), start.getDate() + k));
      if (date > todayKey) break;
      (list || []).forEach((x) => { if (x?.schedule && date >= createdDate(x) && isDue(x, date)) { scheduled += 1; if (doseTaken(x, date)) taken += 1; } });
    }
    return { start: ymd(start), scheduled, taken, current: i === 6 };
  });
}

export function supplementCard(supps, today, { route = ROUTES.nutrition, logTo = ROUTES.nutrition } = {}) {
  const list = (supps || []).filter((x) => x && x.schedule);
  if (!list.length) return null;
  const date = ymd(today);
  const rows = list.map((sp) => { const a = adherence(sp, date); return { sp, a, rate: a.scheduled ? a.taken / a.scheduled : null, single: a.scheduled === 1 && a.taken === 1, waiting: a.scheduled < 1 }; });
  const judged = rows.filter((r) => !r.waiting);
  const band = (r) => (r.rate * 100 >= RULES.target.onTrack * 100 ? "onTrack" : r.rate * 100 >= RULES.target.almost * 100 || r.a.scheduled === 1 ? "almost" : "slipping"); // one missed dose alone is Almost
  const slip = judged.filter((r) => band(r) === "slipping").sort((x, y) => x.rate - y.rate);
  const near = judged.filter((r) => band(r) === "almost").sort((x, y) => x.rate - y.rate);
  const state = !judged.length ? "waiting" : slip.length ? "slipping" : near.length ? "almost" : "onTrack";
  const pick = slip[0] || near[0] || judged.sort((x, y) => y.rate - x.rate)[0] || rows[0];
  const name = titleName(pick.sp.name);
  const more = rows.length > 1 ? `${rows.length - 1} more supplement${rows.length > 2 ? "s" : ""}` : "";
  const sentence = pick.a.countedWeeks ? `${name}: taken on time ${pick.a.doneWeeks} of ${pick.a.countedWeeks} ${pick.a.countedWeeks === 1 ? "week" : "weeks"}` : `${name}: no scheduled dose finished yet`;
  const oneOnTime = state === "onTrack" && pick.single; // F-725: one finished dose, taken on time, is a clear success
  const nudge = state === "waiting" ? `A couple of weeks of ticks fills this in${more ? ` · ${more}` : ""}` : oneOnTime ? `Keeping to your schedule${more ? ` · ${more}` : ""}` : more;
  const evidence = !pick.a.scheduled ? "Start logging to get a score for this goal." : state === "onTrack" ? "You took your supplements as scheduled." : "You missed a dose. Take them as scheduled to be on track.";
  return { id: "supplements", area: "supplements", label: "Supplements", evidence, rowCount: !pick.a.scheduled ? "" : state === "onTrack" ? "on time" : "1 missed", goalLine: "Take as scheduled", circles: { type: "weeks", items: supplementWeekCircles(supplementWeekRows(list, today)) }, state, sentence, title: name, result: pick.a.countedWeeks ? `On time ${pick.a.doneWeeks} of ${pick.a.countedWeeks} ${pick.a.countedWeeks === 1 ? "week" : "weeks"}` : "No dose finished yet", nudge,
    visual: { type: "steps", total: 4, done: pick.a.doneWeeks, expected: pick.a.countedWeeks }, route, logTo, severity: state === "slipping" ? 1 - (pick.rate ?? 0) : 0,
    reason: state === "almost" || state === "slipping" ? `${name}: ${pick.a.taken} of ${pick.a.scheduled} scheduled doses ticked` : "" };
}

/**
 * Today's nudge: supplements due today and not ticked, as one card with a Taken button on it. A new id every day, and it is not hidden just because it
 * was seen (`persist`): it goes away when the dose is ticked or when the person says "Not now". Null when nothing is due.
 */
export function supplementDueCard(supps, today, { route = ROUTES.nutrition } = {}) {
  const date = ymd(today);
  const due = (supps || []).filter((x) => x && x.schedule && isDue(x, date) && !takenOn(x, date));
  if (!due.length || dueCount(supps, date) === 0) return null;
  const one = due.length === 1;
  return { id: `supp-due-${date}`, evidence: "Due today, not taken yet", area: "supplements", label: "Supplements", chip: "Due today", goalLine: one ? `${titleName(due[0].name)} today` : `${due.length} doses today`, circles: { type: "weeks", items: supplementWeekCircles(supplementWeekRows(supps, today)) }, persist: true, state: "notStarted",
    title: one ? `${titleName(due[0].name)} is due today` : `${due.length} supplements are due today`, result: "Tap to log it",
    sentence: one ? `${titleName(due[0].name)} is due today, tap to log it` : `${due.length} supplements are due today, tap to log them`,
    nudge: "Log it here or on Nutrition. NutriCheck only keeps a record.", visual: { type: "steps", total: due.length, done: 0, expected: 0 },
    action: { kind: "take", ids: due.map((x) => x.id), label: one ? "Taken" : "All taken" }, route, logTo: route, severity: 0.5 };
}

const fmtG = (g) => `${Math.round(g * 10) / 10} g`;

/** The food-log extras by day: valueOf(date) -> { value, partial } | null for sugar, saturatedFat, omega3. */
const extraValueOf = (history, key) => {
  const by = new Map();
  (history || []).forEach((e) => { if (!by.has(e.date)) by.set(e.date, []); by.get(e.date).push(e); });
  return (date) => {
    const entries = by.get(date);
    if (!entries?.length) return null;
    const ex = dayExtra(entries, key);
    return ex.state === "none" ? null : { value: ex.value, partial: ex.state === "partial" };
  };
};

/** valueOf(date) for a per-day map: days before the first one ever logged are unknown (null), not missed: nobody fails a goal before starting it. */
export function valueSinceFirst(days, field) {
  const first = Object.keys(days || {}).filter((d) => num(days[d]?.[field]) > 0).sort()[0];
  return (date) => (first && date >= first ? num(days[date]?.[field]) : null);
}

const hasAny = (days, field, dates) => dates.some((d) => num(days?.[d]?.[field]) > 0);

/**
 * Everything on one call. All inputs are plain data (see the widget for where each comes from); missing inputs mean "no such goal".
 *   today, profile ({ weight, goalWeight, startWeight, weightUpdatedAt, waterGoal, meditationGoal }), intake ({ calories }) or null,
 *   history (food log entries), water: { days, goal } , mind: { days, goal }, perWeek, sessionDays (legacy), trainingStats { last7, ever, planAgeDays } (F-761), healthRows,
 *   targets: { sugar, saturatedFat, omega3 } (grams), now (ms, for "days since" weigh-in).
 * -> { goals (sorted, every one, each with its `sig`), summary }. The Home carousel decides which to show: see planDeck.
 */
/**
 * An honest "Not started" card for a core goal that needs something only the person can give (F-751): a short action text instead of the goal line,
 * and the goal-line link opening the place to set it. Empty circles, the same three-row layout.
 */
function setupCard({ id, area, label, text, route, circles }) {
  return { id, area, label, state: "notStarted", goalLine: text, title: text, sentence: `${label}: ${text.charAt(0).toLowerCase()}${text.slice(1)}`, result: "", reason: "", evidence: "Not started", nudge: "", route, logTo: route, circles, severity: 0, setup: true };
}

/** The nine core goals every person who finished goal setup has (F-751), in their fixed order. */
export const CORE_ORDER = ["water", "training", "mind", "calories", "weight", "supplements", "sugar", "saturatedFat", "omega3"];

export function buildGoalTracker(input = {}) {
  const { today = new Date(), trainingDays = null, profile = null, intake = null, history = [], water = null, mind = null, perWeek = 0, sessionDays = 0, trainingStats = null, healthRows = [], targets = null, supplements = [], weightLog = {}, core = false } = input;
  const dates = lastDates(today, 14);
  const cards = [];

  if (core && !profile?.goalWeight) cards.push(setupCard({ id: "weight", area: "weight", label: "Weight", text: "Set a goal weight", route: GOAL_WEIGHT_PATH, circles: { type: "weeks", items: weekCircles({}, today) } }));
  if (profile?.goalWeight) {
    const updated = profile.weightUpdatedAt ? Math.floor((today.getTime() - new Date(profile.weightUpdatedAt).getTime()) / 86400000) : null;
    const logRows = Object.entries(weightLog || {}).map(([date, v]) => ({ date, kg: Number(v.kg) })).filter((r) => r.kg > 0).sort((a, b) => a.date.localeCompare(b.date));
    const last = logRows.at(-1);
    const wl = lockInfo(weightLog || {}, ymd(today));
    const sinceLast = last ? Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12) - new Date(`${last.date}T12:00:00`)) / 86400000) : null;
    const c = weightCard({ weight: last ? last.kg : profile.weight, goalWeight: profile.goalWeight, startWeight: profile.startWeight, updatedDaysAgo: sinceLast ?? (Number.isFinite(updated) ? updated : null), lastDate: last?.date || null, log: logRows, today, locked: wl.locked, nextText: wl.nextText });
    if (c) cards.push(c);
  }

  const health = healthCard(healthRows);
  if (health) cards.push(health);

  const dueNow = supplementDueCard(supplements, today);
  if (dueNow) cards.push(dueNow);
  const supp = supplementCard(supplements, today);
  if (supp) cards.push(supp);
  else if (core) cards.push(setupCard({ id: "supplements", area: "supplements", label: "Supplements", text: "Add a supplement", route: ROUTES.health, circles: { type: "weeks", items: supplementWeekCircles(supplementWeekRows([], today)) } }));

  if (num(perWeek) > 0) { const c = trainingCard({ perWeek, last7: trainingStats?.last7 ?? sessionDays, ever: trainingStats?.ever, planAgeDays: trainingStats?.planAgeDays ?? null, today, dayRows: trainingDays }); if (c) cards.push(c); }
  else if (core) cards.push(setupCard({ id: "training", area: "body", label: "Training", text: "Set a training plan", route: ROUTES.bodyGoals, circles: { type: "days", items: trainingCircles(lastDates(today).map((date) => ({ date, unknown: true })), { to: ROUTES.body }) } }));

  if (water && num(water.goal) > 0 && (core || num(profile?.waterGoal) > 0 || hasAny(water.days, "ml", dates))) {
    const valueOf = valueSinceFirst(water.days, "ml");
    cards.push(dailyCard({ id: "water", area: "hydration", label: "Water", kind: "goal", target: water.goal, valueOf, today, route: ROUTES.hydration, logTo: ROUTES.hydration, dayTo: ROUTES.hydration, active: hasAny(water.days, "ml", lastDates(today)),
      title: () => `${fmtWater(water.goal)} a day`, goalLine: `${fmtWater(water.goal)} per day`,
      fmtAvg: (v) => `${Math.round(v / 100) / 10} L`, fmtDay: fmtWater,
      result: ({ t: tt, today: td, avg }) => `${tt.met === 0 ? "Not reached yet" : `${tt.met} of ${WINDOW} days`}${avg ? ` · avg ${avg}` : ""} · today ${fmtWater(td.value)}`,
      words: ({ t: tt, today: td }) => `Water ${fmtWater(water.goal)}: ${tt.met === 0 ? "not reached yet" : `reached on ${tt.met} of the last ${WINDOW} days`}, today ${fmtWater(td.value)}` }));
  }

  if (mind && num(mind.goal) > 0 && (core || num(profile?.meditationGoal) > 0 || hasAny(mind.days, "minutes", dates))) {
    const valueOf = valueSinceFirst(mind.days, "minutes");
    cards.push(dailyCard({ id: "mind", area: "mind", label: "Mind", kind: "goal", target: mind.goal, valueOf, today, route: ROUTES.mind, logTo: ROUTES.mind, dayTo: ROUTES.mind, active: hasAny(mind.days, "minutes", lastDates(today)),
      title: () => `${fmtMinutes(mind.goal)} a day`, goalLine: `${fmtMinutes(mind.goal)} a day`,
      fmtAvg: (v) => `${Math.round(v)} min`,
      result: ({ t: tt, streak, avg }) => `${tt.met} of ${WINDOW} days${avg ? ` · avg ${avg}` : ""}${streak >= 2 ? ` · ${streak}-day streak` : ""}`,
      words: ({ t: tt, streak }) => `Mind ${fmtMinutes(mind.goal)} a day: ${tt.met} of ${WINDOW} days${streak >= 2 ? `, ${streak}-day streak` : ""}` }));
  }

  if (core && !(num(intake?.calories) > 0)) cards.push(setupCard({ id: "calories", area: "nutrition", label: "Calories", text: "Set a calorie goal", route: ROUTES.nutritionGoals, circles: { type: "days", items: dayCircles(windowDays({ today, kind: "limit", target: 1, valueOf: () => null }), { kind: "limit", target: 1, fmt: String, to: ROUTES.nutrition }) } }));
  if (num(intake?.calories) > 0 && (history.length || core)) {
    const goal = Math.round(intake.calories);
    const by = {};
    history.forEach((e) => { by[e.date] = (by[e.date] || 0) + num(e.nutrition?.calories); });
    const valueOf = (d) => (d in by ? by[d] : null);
    if (core || lastDates(today).some((d) => d in by)) {
      cards.push(dailyCard({ id: "calories", area: "nutrition", label: "Calories", kind: "limit", target: goal, valueOf, today, route: `${ROUTES.nutritionGoals}#targets`, logTo: ROUTES.nutrition, dayTo: ROUTES.nutrition, dayQuery: "&open=all&goal=calories", active: lastDates(today).some((d) => d in by),
        title: () => `Under ${goal.toLocaleString()} kcal a day`,
        fmtAvg: (v) => `${Math.round(v).toLocaleString()} kcal`,
        result: ({ t: tt, avg }) => `${tt.met} of ${tt.considered + tt.pending} days${avg ? ` · avg ${avg}` : ""}`,
        words: ({ t: tt }) => `Calories: under ${goal.toLocaleString()} kcal a day, you kept under it ${tt.met} of the last 7 days` }));
    }
  }

  if ((targets || core) && num(intake?.calories) > 0) {
    const defs = [
      { key: "sugar", label: "Sugar", kind: "limit" },
      { key: "saturatedFat", label: "Saturated fat", kind: "limit" },
      { key: "omega3", label: "Omega-3", kind: "goal" },
    ];
    for (const { key, label, kind } of defs) {
      const target = num(targets?.[key]);
      const valueOf = extraValueOf(history, key);
      const days = windowDays({ today, kind, target, valueOf });
      const known = days.filter((d) => d.value !== null && d.value !== undefined).length;
      if (!(target > 0) || (known === 0 && !core)) continue; // no estimates yet: nothing honest to say (core goals are always shown, Not started)
      cards.push({ minor: true, ...dailyCard({ id: key, area: "nutrition", label, kind, target, valueOf, today, route: `${ROUTES.nutritionGoals}#targets`, logTo: ROUTES.nutrition, dayTo: ROUTES.nutrition, dayQuery: `&open=all&goal=${key}`, active: known > 0,
        title: () => (kind === "limit" ? `Under ${fmtG(target)} a day` : `${fmtG(target)} a day`),
        fmtAvg: (v) => `${target < 10 ? Math.round(v * 10) / 10 : Math.round(v)} g`,
        result: ({ t: tt, avg }) => `${tt.met} of ${tt.met + tt.missed + tt.pending} days${avg ? ` · avg ${avg}` : ""}`,
        words: ({ t: tt }) => {
          if (kind === "limit") return tt.considered < 1 ? `${label}: under ${fmtG(target)} a day, tracked on ${plural(known, "day")} so far` : `${label}: under ${fmtG(target)} a day, you kept under it ${tt.met} of the last 7 days`;
          return tt.considered < 1 ? `${label}: ${fmtG(target)} a day, tracked on ${plural(known, "day")} so far` : `${label}: ${fmtG(target)} a day, reached on ${tt.met} of the last 7 days`;
        } }) });
    }
  }

  // The nine core goals come in one fixed order (extras such as lab results and the due-today nudge first), so equal states keep a steady order.
  if (core) { const pos = (g) => CORE_ORDER.indexOf(g.id); cards.sort((x, y) => pos(x) - pos(y)); }
  const goals = sortGoals(cards);
  return { goals, summary: summarize(goals) };
}

/** Most in need of attention first: by state, then the main goals before the "minor" ones (sugar, saturated fat, omega-3), then how bad. Stable for ties. */
export function sortGoals(goals) {
  return goals.map((g, i) => ({ g, i })).sort((a, b) => STATE_RANK[a.g.state] - STATE_RANK[b.g.state] || Boolean(a.g.minor) - Boolean(b.g.minor) || (b.g.severity || 0) - (a.g.severity || 0) || a.i - b.i).map(({ g }) => g);
}

/**
 * The goal score (F-740, CTO: "on track 1, on the way half, and 0 for not done"; F-758, CTO: "we always start with a perfect score and keep dropping", so a new
 * person starts LOW and climbs): every On track and Done goal counts 1, every Almost goal 0.5, and Slipping, Waiting for data and Not started count 0 but all stay in the
 * total (5 on track + 2 almost + 2 slipping = 6 out of 9; one on track of nine = 1 out of 9). -> { score, total, onTrack, almost, slipping, other, notStarted }
 */
export function goalScore(goals) {
  const list = goals || [];
  const c = { onTrack: 0, almost: 0, slipping: 0, other: 0, notStarted: 0 };
  list.forEach((g) => {
    if (g.state === "onTrack" || g.state === "done") c.onTrack += 1;
    else if (g.state === "almost") c.almost += 1;
    else if (g.state === "slipping") c.slipping += 1;
    else if (g.state === "notStarted") c.notStarted += 1;
    else c.other += 1;
  });
  return { score: c.onTrack + c.almost * 0.5, total: list.length, ...c };
}
/**
 * The same score from stored states ({ goalId: state }) so a snapshot saved under an older rule is judged by today's: the total is the nine core goals plus any extra
 * goal in the snapshot; a core goal missing from it counts as Not started. -> { score, total }
 */
export function scoreFromStates(perGoal, coreIds = CORE_ORDER) {
  const states = perGoal && typeof perGoal === "object" ? perGoal : {};
  const ids = [...new Set([...coreIds, ...Object.keys(states)])];
  const score = ids.reduce((t, id) => t + (states[id] === "onTrack" || states[id] === "done" ? 1 : states[id] === "almost" ? 0.5 : 0), 0);
  return { score, total: ids.length };
}
/** "6", "5.5": whole numbers, one decimal only when needed. */
/**
 * The personal breakdown behind the score (F-744): one row per goal with its points (on track and done 1, almost 0.5, the rest 0), slipping first so the
 * person sees what to fix; the totals ({ counts, points, total, out10 }) and the one change that would raise the score most (`tip`: the first slipping goal moves up
 * to almost, else the first almost goal to on track; each is +0.5 point, so 0.5 / total * 10 out of 10), null when nothing is slipping or almost.
 */
export function scoreBreakdown(goals) {
  const list = goals || [];
  const { score, total, onTrack, almost, slipping, other, notStarted } = goalScore(list);
  const pts = (g) => (g.state === "onTrack" || g.state === "done" ? 1 : g.state === "almost" ? 0.5 : 0);
  const order = { slipping: 0, almost: 1, waiting: 2, notStarted: 3, onTrack: 4, done: 5 }; // what to fix first; Not started goals are listed with 0 points (F-758)
  const rows = list.map((g, i) => ({ i, id: g.id, label: g.label, area: g.area, state: g.state, points: pts(g), reason: g.evidence || "", full: g.evidence || "", action: g.state === "notStarted" || g.state === "waiting" ? "Not started" : g.state === "onTrack" || g.state === "done" ? "Keep it up" : ROW_ACTION[g.id] || actionFor(g), count: g.rowCount || "" }))
    .sort((a, b) => (order[a.state] ?? 6) - (order[b.state] ?? 6) || a.i - b.i).map(({ i, ...r }) => r); // eslint-disable-line no-unused-vars
  // The biggest gain: starting a Not started goal (0 to on track is +1 point, the easiest being water), else a slipping goal up to almost, else an almost one to on track (+0.5).
  const fresh = rows.filter((r) => r.state === "notStarted");
  const target = fresh.find((r) => r.id === "water") || fresh[0] || rows.find((r) => r.state === "slipping") || rows.find((r) => r.state === "almost");
  const pointsUp = target ? (target.state === "notStarted" ? 1 : 0.5) : 0;
  const gain = total > 0 ? scoreOutOf10(pointsUp, total) : 0;
  const tip = target ? { id: target.id, label: target.label, from: target.state, to: target.state === "slipping" ? "almost" : "onTrack", gain } : null;
  return { rows, total, points: score, out10: scoreOutOf10(score, total), counts: { onTrack, almost, slipping, other, notStarted }, tip };
}

/** The score as a number out of 10 (F-742, CTO: "make the score on 10"): score / total * 10, one decimal, half up. 0 with no goals. Computed at display time from the stored score and total. */
export const scoreOutOf10 = (score, total) => (total > 0 ? Math.floor((score / total) * 100 + 0.5 + 1e-9) / 10 : 0);
/** "6.7", "7", "10"; "No score yet" when there is no goal. */
export const outOf10Text = (score, total) => (total > 0 ? String(scoreOutOf10(score, total)) : "No score yet");
export const scoreText = (n) => (Number.isInteger(n) ? String(n) : (Math.round(n * 10) / 10).toFixed(1));

/** The headline and counts: "3 of 4 goals on track this week", plus the one to watch. */
/** The short action beside a row's count in the score sheet (F-763): the imperative, short. */
export const ROW_ACTION = { water: "Drink water regularly", training: "Exercise", mind: "Take a few minutes for your mind", calories: "Keep under your calorie limit", sugar: "Keep under your sugar limit", saturatedFat: "Keep under your saturated fat limit", omega3: "Include omega-3 foods", supplements: "Take your supplements", weight: "Weigh in weekly" };

/** What to do for a goal that needs attention (F-762, CTO: "say drink water regularly / exercise"): one imperative phrase per goal id, one source. */
export const ACTION_TEXT = {
  water: "Drink water regularly", training: "Exercise", mind: "Take a few minutes for your mind", calories: "Stay under your calorie limit",
  sugar: "Cut back on sugar", saturatedFat: "Go easy on saturated fat", omega3: "Eat omega-3 rich foods", supplements: "Take your supplements", weight: "Update your weight this week",
};
/** The phrase for one goal; a lab-result goal (or any other) reads "Work on <goal name>". */
export const actionFor = (g) => ACTION_TEXT[g?.id] || `Work on ${String(g?.label || "this goal").toLowerCase()}`;

export function summarize(goals) {
  const total = goals.length;
  const counts = { done: 0, onTrack: 0, almost: 0, slipping: 0, notStarted: 0, waiting: 0 };
  goals.forEach((g) => { counts[g.state] += 1; });
  const good = counts.done + counts.onTrack;
  const worst = goals.find((g) => g.state === "slipping") || null;
  if (!total) return { total, scored: 0, counts, good, headline: "", sub: "", worst: null };
  const headline = counts.notStarted + counts.waiting === total ? (total === 1 ? "1 goal to get going" : `${total} goals to get going`) : `${good} of ${total} ${total === 1 ? "goal" : "goals"} on track this week`;
  const sub = worst ? `${worst.label} is the one slipping this week.` : counts.notStarted + counts.waiting === total ? "Log today and this fills in." : good === total ? "Everything is where it should be. Keep it up." : counts.almost ? `Nothing is slipping. ${counts.almost === 1 ? "One is" : `${counts.almost} are`} almost there.` : "Nothing is slipping. A few are still waiting on data.";
  return { total, scored: goalScore(goals).total, counts, good, score: goalScore(goals).score, headline, sub, worst, slippingGoals: goals.filter((g) => g.state === "slipping").map((g) => ({ id: g.id, label: g.label })), almostGoals: goals.filter((g) => g.state === "almost").map((g) => ({ id: g.id, label: g.label })) };
}

/** The tiny value on a goal chip (F-734): "1/7" from "1 of 7 days", "0/4" from "0 of 4 done"; the weight shows its kg; otherwise nothing. */
export function chipMini(g) {
  const m = /^(\d+)\/(\d+)/.exec(g?.rowCount || "") || /(\d+) of (\d+)/.exec(g?.result || ""); // always n/7 for daily goals, n/target for training (F-763)
  if (m) return `${m[1]}/${m[2]}`;
  if (g?.area === "weight" && g.visual?.now) return g.visual.now;
  return "";
}

/**
 * The top 3 under THIS WEEK (F-762, F-763): at most 3 lines, one imperative phrase per goal that needs attention, most severe first ("Drink water regularly", "Exercise"); no "+N more" (`more` stays 0). Nothing slipping but some almost: the same phrases with `prefix` "Almost there:". All on track: "All goals on track. Nice."; nothing started: "Log today to start your goals".
 */
export function heroLines(summary) {
  const c = summary?.counts || {};
  const pick = (list, prefix) => ({ lines: list.slice(0, 3).map(actionFor), more: 0, prefix });
  if (summary?.slippingGoals?.length) return pick(summary.slippingGoals, "");
  if (c.almost && summary?.almostGoals?.length) return pick(summary.almostGoals, "Almost there:");
  const msg = summary?.total && c.notStarted + c.waiting === summary.total ? "Log today to start your goals" : c.notStarted + c.waiting > 0 ? "Nothing is slipping. Keep going" : "All goals on track. Nice.";
  return { lines: [msg], more: 0, prefix: "", message: true };
}

/** The text a screen reader gets for the hero: "Goal score 6.7 out of 10. To do: drink water regularly, exercise". No counts (the legend is gone, F-763). */
export function heroLabel(summary) {
  if (!((summary?.scored ?? summary?.total) > 0)) return "No score yet";
  const h = heroLines(summary);
  const todo = h.message ? "" : `. To do: ${h.lines.map((l) => l.charAt(0).toLowerCase() + l.slice(1)).join(", ")}`;
  return `Goal score ${outOf10Text(summary.score ?? 0, summary.scored ?? summary.total)} out of 10${todo}`;
}

export const GROUPS = [
  { key: "attention", label: "Needs attention" },
  { key: "almost", label: "Almost there" },
  { key: "waiting", label: "Waiting for data" },
  { key: "onTrack", label: "On track" },
  { key: "done", label: "Done" },
  { key: "notStarted", label: "Not started" },
];

/**
 * Every goal for the Goal tracker page, grouped by status: [{ key, label, rows: [{ goal }] }].
 * Slipping = Needs attention, then Almost there, Waiting for data, Not started, On track, Done. Empty groups are left out.
 * Inside a group the order of `goals` (most behind first) is kept. No "New" group or badge (F-743).
 */
export function groupGoalsForPage(goals) {
  const keyOf = (g) => (g.state === "slipping" ? "attention" : g.state);
  return GROUPS.map(({ key, label }) => ({ key, label, rows: (goals || []).filter((g) => keyOf(g) === key).map((goal) => ({ goal })) })).filter((g) => g.rows.length);
}
