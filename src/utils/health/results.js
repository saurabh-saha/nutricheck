// The "worth mentioning to your doctor" list: one row per marker with a small range bar, grouped by area, food-relevant markers apart
// from the rest. Pure: takes the notices from rules.js, returns plain data for the UI.
import { markerInfo } from "./markers.js";
import { infoFor } from "./markerInfo.js";
import { deviation } from "./markers.js";

export const COLLAPSE_AT = 4; // a group with more rows than this starts collapsed ("Blood count (5)")

// The catalogue groups are the labels. Markers we do not know are "Other results" (collapsed by default).
export const GROUP_LABEL = { Other: "Other results" };

const SHORT = { ldl: "LDL", hdl: "HDL", total_cholesterol: "Total chol.", non_hdl: "Non-HDL", triglycerides: "Triglycerides", hba1c: "HbA1c", glucose_fasting: "Fasting glucose", vitamin_d: "Vitamin D", vitamin_b12: "B12", uric_acid: "Uric acid", sgpt: "ALT", sgot: "AST" };
/** A short name for a chip: "LDL", "Ferritin". */
export const shortName = (marker) => SHORT[marker.key] || marker.name;
const num = (v) => (Math.round(v * 100) / 100).toLocaleString();
/** "LDL 166.6 · high" */
export const reasonChip = (marker, dir) => `${shortName(marker)} ${num(marker.value)} · ${dir}`;

/**
 * Where a value sits against its usual range, for a small bar: { dot, bandStart, bandEnd } as percentages 0 to 100, or null without a usable range.
 * With both limits the usual range is the middle half of the bar; with one limit it is the half on the safe side.
 */
export function rangeBar({ value, low, high }) {
  let min, max, bandStart, bandEnd;
  if (low != null && high != null && high > low) { const span = high - low; min = low - span * 0.5; max = high + span * 0.5; bandStart = 25; bandEnd = 75; }
  else if (high != null && low == null && high > 0) { min = 0; max = high * 2; bandStart = 0; bandEnd = 50; }
  else if (low != null && high == null && low > 0) { min = 0; max = low * 2; bandStart = 50; bandEnd = 100; }
  else return null;
  const dot = Math.min(97, Math.max(3, ((value - min) / (max - min)) * 100));
  return { dot, bandStart, bandEnd };
}

/**
 * A range scale to scale on a clamped axis, shared by the Results list and the Goals cards.
 * zones: [{ from, to, tone }] as percentages, tone "ok" (usual range), "mild" (a little out) or "far"; only the sides that exist are drawn.
 * pos(v) gives a clamped 0 to 100 position; `beyond` says a value is past the axis end ("low" | "high"), so the page can add a ▸ cue.
 * With one limit the axis is 0 to twice the limit; with two it adds the width of the range on each side. Null without a usable range.
 */
export function rangeScale({ value, low, high, goal = null, baseline = null }) {
  let min, max;
  const hasBoth = low != null && high != null && high > low;
  if (hasBoth) { const span = high - low; min = Math.max(0, low - span); max = high + span; }
  else if (high != null && low == null && high > 0) { min = 0; max = high * 2; }
  else if (low != null && high == null && low > 0) { min = 0; max = low * 2; }
  else return null;
  const at = (v) => ((v - min) / (max - min)) * 100;
  const pos = (v) => Math.min(100, Math.max(0, at(v)));
  const zones = [];
  const add = (a, b, tone) => { if (b > a) zones.push({ from: pos(a), to: pos(b), tone }); };
  const lo = low != null ? low : null, hi = high != null ? high : null;
  const slack = (hasBoth ? high - low : (hi ?? lo)) * 0.25; // "a little out" is a quarter of the range (or of the limit) beyond the edge
  if (lo != null) { add(min, lo - slack, "far"); add(lo - slack, lo, "mild"); }
  add(lo != null ? lo : min, hi != null ? hi : max, "ok");
  if (hi != null) { add(hi, hi + slack, "mild"); add(hi + slack, max, "far"); }
  const zoneOf = (v) => (lo != null && v < lo ? (v < lo - slack ? "far" : "mild") : hi != null && v > hi ? (v > hi + slack ? "far" : "mild") : "ok");
  const num = (v) => (Number.isFinite(v) ? v : null);
  return {
    min, max, zones,
    now: pos(value), beyond: value < min ? "low" : value > max ? "high" : null, tone: zoneOf(value),
    goal: num(goal) == null ? null : pos(goal),
    baseline: num(baseline) == null ? null : pos(baseline),
  };
}

const rangeText = (m) => (m.low != null && m.high != null ? `${m.low} to ${m.high}` : m.high != null ? `up to ${m.high}` : m.low != null ? `from ${m.low}` : "");

function toRow(n) {
  const m = n.marker;
  const dir = m.flag === "low" || m.flag === "high" ? m.flag : m.low != null && m.value < m.low ? "low" : "high";
  return { key: m.key, name: m.name, value: m.value, unit: m.unit, usual: rangeText(m), dir, level: n.level, deviation: deviation(m), bar: rangeBar(m), scale: rangeScale(m), group: markerInfo(m.key)?.group || GROUP_LABEL.Other, info: infoFor(m.key), marker: m };
}

const RANK = { severe: 0, mention: 1, none: 2, ok: 3 };
const byWorst = (a, b) => (a.level === b.level ? b.deviation - a.deviation : RANK[a.level] - RANK[b.level]);

/** rows -> [{ label, rows, collapsed }]: worst group first, rows worst first. */
export function groupRows(rows) {
  const map = new Map();
  for (const r of [...rows].sort(byWorst)) { if (!map.has(r.group)) map.set(r.group, []); map.get(r.group).push(r); }
  return [...map].map(([label, rs]) => ({ label, rows: rs, collapsed: rs.length > COLLAPSE_AT }));
}

/**
 * notices (rules.js) -> { food, other, check }:
 *   food: groups of rows for markers that have a food angle (these may appear in the food guidance sheet),
 *   other: groups of rows for the rest (blood-count items and the like: Health page only),
 *   check: "check this value" notices.
 */
export function splitResults(notices, hasFoodAngle) {
  const rows = (notices || []).filter((n) => n.level === "severe" || n.level === "mention").map(toRow);
  return {
    food: groupRows(rows.filter((r) => hasFoodAngle(r.key))),
    other: groupRows(rows.filter((r) => !hasFoodAngle(r.key))),
    check: (notices || []).filter((n) => n.level === "check"),
  };
}
export const countRows = (groups) => groups.reduce((s, g) => s + g.rows.length, 0);

/** Every marker as a row (in range too), for the Results tab. level: "severe" | "mention" | "ok" | "none" (no range). */
export function allRows(markers, notices) {
  return (markers || []).map((m) => {
    const n = (notices || []).find((x) => x.marker === m);
    const out = m.flag === "low" || m.flag === "high";
    const level = n && (n.level === "severe" || n.level === "mention") ? n.level : out ? "mention" : m.flag === "normal" ? "ok" : "none";
    return { key: m.key, name: m.name, value: m.value, unit: m.unit, usual: rangeText(m), dir: out ? m.flag : m.flag === "normal" ? "in range" : "", level, outOfRange: out, deviation: deviation(m), bar: rangeBar(m), scale: rangeScale(m), group: markerInfo(m.key)?.group || GROUP_LABEL.Other, info: infoFor(m.key), marker: m };
  });
}

/** Search by name and filter by "all" | "out" | "in". */
export function filterRows(rows, { query = "", filter = "all" } = {}) {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => (!q || r.name.toLowerCase().includes(q) || r.group.toLowerCase().includes(q)) && (filter === "out" ? r.outOfRange : filter === "in" ? !r.outOfRange : true));
}

/** Which groups start open on the Results list: those with something out of range, never "Other results", all of them while searching. */
export function groupOpenByDefault(group, { searching = false } = {}) {
  // Every group starts collapsed; only a search with text keeps its matching groups open. An explicit tap opens one.
  return !!searching && group.rows.length > 0;
}

export const FILTER_IDS = ["all", "out", "in"];
const FILTER_KEY = "nutricheck-health-filter"; // the last filter chosen, kept for this session only (an id, no health data)
export const rememberFilter = (id, storage = globalThis.sessionStorage) => { try { if (FILTER_IDS.includes(id)) storage?.setItem(FILTER_KEY, id); } catch { /* private mode */ } };
export const rememberedFilter = (storage = globalThis.sessionStorage) => { try { const f = storage?.getItem(FILTER_KEY); return FILTER_IDS.includes(f) ? f : null; } catch { return null; } };

/**
 * The filter the Results list opens on: "out" by default, or the one chosen earlier this session. With nothing out of range there is
 * nothing to show under "out", so it opens on "all" whatever was remembered.
 */
export function startFilter(rows, remembered = null) {
  const anyOut = (rows || []).some((r) => r.outOfRange);
  if (!anyOut) return "all";
  return FILTER_IDS.includes(remembered) ? remembered : "out";
}

/** The small hint under the chips while "out of range" is showing: { text, action } or null. */
export const filterHint = (rows, filter) => (filter === "out" ? { text: `Showing out of range (${(rows || []).filter((r) => r.outOfRange).length}).`, action: "Show all" } : null);
