// The daily goal score history (F-740). One snapshot per local day: { date, score, total, counts, perGoal, labels, createdAt, updatedAt, backfilled? }.
// Pure helpers (no storage): the store is goalScoreStore.js. Every snapshot keeps its own total because the number of goals changes over time.
import { goalScore, scoreFromStates, scoreOutOf10 } from "./goalTracker.js";

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const STATES = ["onTrack", "done", "almost", "slipping", "waiting", "notStarted"];

/** A snapshot of `goals` (the goal objects of buildGoalTracker) for the day `date`. */
export function makeSnapshot({ goals, date, now = Date.now(), backfilled = false }) {
  const s = goalScore(goals);
  const perGoal = {}, labels = {};
  (goals || []).forEach((g) => { perGoal[g.id] = g.state; labels[g.id] = g.label; });
  const j = scoreFromStates(perGoal); // the stored number is the one a later read would work out (F-758)
  const snap = { date, score: j.score, total: j.total, counts: { onTrack: s.onTrack, almost: s.almost, slipping: s.slipping, other: s.other }, perGoal, labels, createdAt: now, updatedAt: now };
  if (backfilled) snap.backfilled = true;
  return snap;
}

/** One stored or fetched value, cleaned: junk becomes null. */
export function cleanSnapshot(date, v) {
  if (!DATE.test(date) || !v || typeof v !== "object" || !(num(v.total) > 0)) return null;
  const perGoal = {}, labels = {};
  Object.entries(v.perGoal || {}).slice(0, 60).forEach(([id, st]) => { if (STATES.includes(st)) { perGoal[String(id).slice(0, 40)] = st; labels[String(id).slice(0, 40)] = String(v.labels?.[id] ?? id).slice(0, 40); } });
  const c = v.counts || {};
  const out = { date, score: Math.max(0, num(v.score)), total: Math.round(num(v.total)), counts: { onTrack: num(c.onTrack), almost: num(c.almost), slipping: num(c.slipping), other: num(c.other) }, perGoal, labels, createdAt: num(v.createdAt), updatedAt: num(v.updatedAt) };
  if (v.backfilled) out.backfilled = true;
  // F-758: a snapshot saved under an older rule (Not started left out of the total) is judged by today's rule, from its stored states. No migration.
  if (Object.keys(perGoal).length) { const r = scoreFromStates(perGoal); out.score = r.score; out.total = r.total; }
  return out;
}
/** Only days the app really recorded (F-759b): an old estimated day (`backfilled`) is ignored by every reader; the flag is read only here and in the purge. */
export const isRecorded = (v) => Boolean(v) && v.backfilled !== true;
export function normalizeScores(raw) {
  const out = {};
  Object.entries(raw && typeof raw === "object" ? raw : {}).forEach(([d, v]) => { const c = cleanSnapshot(d, v); if (c && isRecorded(c)) out[d] = c; });
  return out;
}

/**
 * Write a snapshot into the map: never a future day; the same day is overwritten (createdAt kept). An ESTIMATE (backfilled) never replaces a real
 * snapshot. -> the new map (the same map when nothing changed).
 */
export function upsertSnapshot(map, snap, today = dayKey(new Date())) {
  if (!snap || snap.date > today) return map;
  const old = map[snap.date];
  if (old && snap.backfilled && !old.backfilled) return map;
  return { ...map, [snap.date]: { ...snap, createdAt: old?.createdAt || snap.createdAt } };
}

/** The day's snapshot is unchanged when states and totals match (so a reload does not rewrite it). */
export const sameSnapshot = (a, b) => Boolean(a && b) && a.score === b.score && a.total === b.total && JSON.stringify(a.perGoal) === JSON.stringify(b.perGoal) && Boolean(a.backfilled) === Boolean(b.backfilled);

/** Two copies of the history (device and account): per day the newest updatedAt wins. */
export function mergeScoreLogs(local, remote) {
  const out = { ...normalizeScores(local) };
  Object.entries(normalizeScores(remote)).forEach(([d, v]) => { if (!out[d] || v.updatedAt > out[d].updatedAt) out[d] = v; });
  return out;
}

/** Newest first. */
export const scoreRows = (map) => Object.values(map).filter(isRecorded).sort((a, b) => b.date.localeCompare(a.date));

/** The last `n` days with a snapshot, oldest first, for the chart: [{ date, score, total, frac }]. */
export function scoreSeries(map, n = 30, today = dayKey(new Date())) {
  const from = dayKey(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)) - (n - 1)));
  return scoreRows(map).filter((r) => r.date >= from && r.date <= today).reverse().map((r) => ({ date: r.date, score: r.score, total: r.total, frac: r.total ? r.score / r.total : 0 }));
}

/** The goals worth listing under a collapsed day: the slipping ones, and any whose state changed since the day before. [{ id, label, state, changed }] */
export function highlightGoals(snap, prev) {
  return Object.entries(snap.perGoal).map(([id, state]) => ({ id, label: snap.labels?.[id] || id, state, changed: Boolean(prev && prev.perGoal[id] && prev.perGoal[id] !== state) }))
    .filter((g) => g.state === "slipping" || g.changed);
}

// ---- This week against last week (F-758) ----------------------------------------------------------------------------------------------
const parse = (d) => (typeof d === "string" ? new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) : new Date(d.getFullYear(), d.getMonth(), d.getDate()));
/** The Monday-to-Sunday week a date is in: { start, end } as YYYY-MM-DD. */
export function weekRange(date) {
  const d = parse(date);
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return { start: dayKey(mon), end: dayKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6)) };
}
/** The week before the one `date` is in. */
export function lastWeekRange(date) {
  const { start } = weekRange(date);
  const d = parse(start);
  return weekRange(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
}
export const MIN_WEEK_DAYS = 3;
/**
 * Last week's score: the average of the daily snapshots from last Monday to Sunday (each judged by today's rule, see cleanSnapshot). Days with no snapshot are skipped.
 * -> { out10, days, estimated, enough, range }; `enough` is false (and out10 null) with fewer than MIN_WEEK_DAYS days; `estimated` is always false now (only recorded days are used).
 */
export function lastWeekScore(map, today = new Date()) {
  const range = lastWeekRange(today);
  const snaps = Object.values(map || {}).filter((r) => isRecorded(r) && r.date >= range.start && r.date <= range.end && r.total > 0);
  if (snaps.length < MIN_WEEK_DAYS) return { out10: null, days: snaps.length, estimated: false, enough: false, range };
  const avg = snaps.reduce((t, r) => t + scoreOutOf10(r.score, r.total) * 1, 0) / snaps.length;
  return { out10: Math.floor(avg * 10 + 0.5 + 1e-9) / 10, days: snaps.length, estimated: false, enough: true, range };
}
/** This week against last week: { tenths, text, dir } with text "+1.5", "-0.8" or "no change" (one decimal, compared on the shown numbers). null without last week. */
export function weekDelta(now, last) {
  if (last === null || last === undefined || now === null || now === undefined) return null;
  const tenths = Math.round(now * 10) - Math.round(last * 10);
  if (tenths === 0) return { tenths: 0, text: "no change", dir: "same" };
  return { tenths, text: `${tenths > 0 ? "+" : "-"}${Math.abs(tenths / 10).toFixed(1)}`, dir: tenths > 0 ? "up" : "down" };
}
