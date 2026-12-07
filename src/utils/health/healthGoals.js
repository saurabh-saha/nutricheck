// Goals for lab markers: "reduce how much". Reports are the only data. For each marker: where it started (the first report), where it is now
// (the latest), a goal (by default the edge of its usual range on the side it is out of), and how far along that is. Neutral and plain.

import { markerInfo } from "./markers.js";
import { rangeScale } from "./results.js";

const round = (n) => Math.round(n * 100) / 100;

// Groups whose results have no sensible "goal to work on": blood-count details (platelet indices and the like), urine, hormones, inflammation.
const NO_GOAL_GROUPS = new Set(["Blood count", "Urine", "Hormones", "Inflammation"]);
/** Does this marker get a goal automatically? Not derived duplicates, not unknown tests, not blood-count details (haemoglobin is the exception). */
export function autoGoalWorthy(key) {
  const info = markerInfo(key);
  if (!info || info.derived) return false;
  if (key === "hemoglobin") return true;
  return !NO_GOAL_GROUPS.has(info.group);
}


/** Values of one marker across reports, oldest first: [{ date, value }]. */
export function seriesFor(reports, key) {
  const out = [];
  for (const r of reports || []) {
    const m = (r.markers || []).find((x) => x.key === key);
    if (m && Number.isFinite(m.value) && r.date) out.push({ date: r.date, value: m.value, marker: m });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** The default goal: the edge of the usual range the marker is out of; null when it is in range or has no range. */
export function defaultGoal(marker) {
  if (!marker) return null;
  if (marker.high != null && marker.value > marker.high) return { goal: marker.high, dir: "down" };
  if (marker.low != null && marker.value < marker.low) return { goal: marker.low, dir: "up" };
  return null;
}

/**
 * Progress from the first report to the latest toward a goal.
 * -> { baseline, latest, goal, dir: "down"|"up", pct (can be negative), trend: "better"|"worse"|"same", reached, reports }.
 * With one report the baseline is the latest (0% along). dir is where the goal lies from the baseline.
 */
export function progress(series, goal) {
  if (!series.length || !Number.isFinite(goal)) return null;
  const baseline = series[0].value, latest = series[series.length - 1].value;
  const dir = goal < baseline ? "down" : "up";
  const span = Math.abs(baseline - goal);
  const moved = dir === "down" ? baseline - latest : latest - baseline;
  const pct = span === 0 ? 100 : Math.round((moved / span) * 100);
  const reached = dir === "down" ? latest <= goal : latest >= goal;
  const prev = series.length > 1 ? series[series.length - 2].value : baseline;
  const step = dir === "down" ? prev - latest : latest - prev;
  const trend = series.length < 2 || Math.abs(step) < 1e-9 ? "same" : step > 0 ? "better" : "worse";
  return { baseline, latest, goal, dir, pct: reached ? Math.max(pct, 100) : pct, trend, reached, reports: series.length };
}

/** "LDL cholesterol 166.6 -> 150.2, goal under 100: 25% of the way." in neutral words. */
export function progressText(name, p, unit = "") {
  const u = unit ? ` ${unit}` : "";
  const goalWord = p.dir === "down" ? "under" : "over";
  if (p.reached) return `${name} ${round(p.latest)}${u}: you are at your goal (${goalWord} ${round(p.goal)}).`;
  if (p.reports < 2) return `${name} ${round(p.latest)}${u}, goal ${goalWord} ${round(p.goal)}. A second report will show how it moves.`;
  const how = p.pct < 0 ? "moved the other way" : `${p.pct}% of the way`;
  return `${name} ${round(p.baseline)} -> ${round(p.latest)}${u}, goal ${goalWord} ${round(p.goal)}: ${how}.`;
}

/**
 * The goals shown: every out-of-range marker that is worth working on (see autoGoalWorthy), already filled in with the nearest edge of its usual
 * range, plus anything the person added or edited, minus anything they removed. Nothing to set up.
 * saved: { goals: { [key]: number }, tracked: string[], removed: string[] } (older saves without any of these still work).
 */
export function goalRows(reports, latestMarkers, saved = {}) {
  const goals = saved.goals || {}, removed = new Set(saved.removed || []);
  const keys = new Set((latestMarkers || []).filter((m) => defaultGoal(m) && autoGoalWorthy(m.key)).map((m) => m.key));
  // A result that was out of range in the earliest report keeps its goal once it is back in range, so it shows as reached instead of vanishing.
  if ((reports || []).length > 1) for (const m of [...reports].sort((a, b) => a.date.localeCompare(b.date))[0].markers || []) if (defaultGoal(m) && autoGoalWorthy(m.key)) keys.add(m.key);
  for (const k of saved.tracked || []) keys.add(k);
  for (const k of Object.keys(goals)) keys.add(k); // a goal the person set before always stays
  return [...keys].filter((k) => !removed.has(k)).map((key) => {
    const marker = (latestMarkers || []).find((m) => m.key === key);
    if (!marker) return null;
    const series = seriesFor(reports, key);
    const d = defaultGoal(marker) || defaultGoal(series[0]?.marker); // in range now: the goal it started from
    const goal = Number.isFinite(goals[key]) ? goals[key] : d?.goal;
    const group = markerInfo(key)?.group || "Other results";
    if (!Number.isFinite(goal)) return { key, marker, series, group, goal: null, progress: null, edited: false, gap: 0 };
    const p = progress(series, goal);
    const gap = p && !p.reached ? Math.abs(p.latest - goal) / Math.max(Math.abs(goal), 1e-9) : 0;
    return { key, marker, series, group, goal, defaultGoal: d?.goal ?? null, edited: Number.isFinite(goals[key]), progress: p, gap, bar: barPosition(p), scale: rangeScale({ value: marker.value, low: marker.low, high: marker.high, goal, baseline: p && p.reports >= 2 ? p.baseline : null }) };
  }).filter(Boolean);
}

/** Where the current value sits on the bar from the first report (0%) to the goal (100%); a value that moved the wrong way stays at 0. */
export function barPosition(p) {
  if (!p) return null;
  return { current: Math.min(100, Math.max(0, p.pct)), reached: p.reached };
}

/** The state chip: Waiting (one report), Improving, Same, Worse, or Reached. */
export function goalState(row) {
  const p = row.progress;
  if (!p) return "none";
  if (p.reached) return "reached";
  if (p.reports < 2) return "waiting";
  return p.trend === "better" ? "improving" : p.trend === "worse" ? "worse" : "same";
}

/** Rows by area, the furthest from goal first inside each; the area with the furthest goal comes first. */
export function groupGoals(rows) {
  const by = new Map();
  for (const r of [...rows].sort((a, b) => b.gap - a.gap)) { if (!by.has(r.group)) by.set(r.group, []); by.get(r.group).push(r); }
  return [...by].map(([label, rs]) => ({ label, rows: rs }));
}

/** "5 goals · 1 moving the right way · next report due 7 May", or a calm line with one report. */
export function goalSummary(rows, dueLabel = "") {
  const n = rows.length;
  if (!n) return "Everything is in range, so there are no goals to work on right now.";
  const improving = rows.filter((r) => goalState(r) === "improving").length;
  const waiting = rows.every((r) => goalState(r) === "waiting" || goalState(r) === "none");
  const bits = [`${n} goal${n === 1 ? "" : "s"}`, waiting ? "waiting for your next report" : `${improving} moving the right way`];
  if (dueLabel) bits.push(dueLabel);
  return bits.join(" · ");
}

/** "166.6 now, goal under 100 mg/dL" in one line. */
export const nowLine = (row) => `${round(row.progress.latest)} now, goal ${row.progress.dir === "down" ? "under" : "over"} ${round(row.goal)}${row.marker.unit ? ` ${row.marker.unit}` : ""}`;
