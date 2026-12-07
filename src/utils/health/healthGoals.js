// Goals for lab markers: "reduce how much". Reports are the only data. For each marker: where it started (the first report), where it is now
// (the latest), a goal (by default the edge of its usual range on the side it is out of), and how far along that is. Neutral and plain.

const round = (n) => Math.round(n * 100) / 100;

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
 * The markers to track by default (out of range in the latest report), with any goals the person edited or markers they added or removed.
 * saved: { goals: { [key]: number }, tracked: string[] | null, removed: string[] }.
 */
export function goalRows(reports, latestMarkers, saved = {}) {
  const goals = saved.goals || {}, removed = new Set(saved.removed || []);
  const keys = new Set((latestMarkers || []).filter((m) => defaultGoal(m)).map((m) => m.key));
  for (const k of saved.tracked || []) keys.add(k);
  return [...keys].filter((k) => !removed.has(k)).map((key) => {
    const marker = (latestMarkers || []).find((m) => m.key === key);
    if (!marker) return null;
    const series = seriesFor(reports, key);
    const d = defaultGoal(marker);
    const goal = Number.isFinite(goals[key]) ? goals[key] : d?.goal;
    if (!Number.isFinite(goal)) return { key, marker, series, goal: null, progress: null, edited: false };
    return { key, marker, series, goal, defaultGoal: d?.goal ?? null, edited: Number.isFinite(goals[key]), progress: progress(series, goal) };
  }).filter(Boolean);
}
