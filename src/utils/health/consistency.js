// Sanity checks on a set of results: does a value agree with its own name, its range and the markers it is calculated from?
// A result that fails is shown as "check this value" and never raises a doctor notice. Pure; made for the review sheet and the notices.
import { markerInfo } from "./markers.js";

export const RATIO_TOLERANCE = 0.15; // a calculated ratio may differ from the one we work out by 15% (labs round their inputs)
export const EXTREME_FACTOR = 50; // a value 50x past the range, or 1/50 of it, is more likely a misread than a result

const find = (markers, key) => markers.find((m) => m.key === key);
const close = (a, b) => b !== 0 && Math.abs(a - b) / Math.abs(b) <= RATIO_TOLERANCE;

// Printed ranges that cannot belong to the ratio's direction (an inverted copy of another ratio's range, for example).
const PLAUSIBLE_UPPER = { hdl_ldl_ratio: { max: 2 }, ldl_hdl_ratio: { min: 1 }, chol_hdl_ratio: { min: 2 } };

const FROM = {
  ldl_hdl_ratio: (m) => (find(m, "ldl") && find(m, "hdl") ? [find(m, "ldl").value / find(m, "hdl").value, "LDL and HDL"] : null),
  hdl_ldl_ratio: (m) => (find(m, "ldl") && find(m, "hdl") ? [find(m, "hdl").value / find(m, "ldl").value, "LDL and HDL"] : null),
  chol_hdl_ratio: (m) => (find(m, "total_cholesterol") && find(m, "hdl") ? [find(m, "total_cholesterol").value / find(m, "hdl").value, "total cholesterol and HDL"] : null),
};
const round = (n) => Math.round(n * 100) / 100;

/** The two LDL/HDL directions are one measurement, inverted: true when both are present and each is about 1 / the other. */
export function invertedPair(markers) {
  const a = find(markers, "ldl_hdl_ratio"), b = find(markers, "hdl_ldl_ratio");
  return a && b && a.value > 0 && b.value > 0 && close(1 / a.value, b.value) ? [a, b] : null;
}

/**
 * markers -> an array (same order) of lists of plain-language problems, empty when a result looks fine.
 * Checks: range the wrong way round, a value absurdly far from its range, a ratio that disagrees with the markers it is calculated from,
 * a ratio range that cannot belong to its direction, and the same ratio listed twice, inverted.
 */
export function consistencyIssues(markers) {
  const list = markers || [];
  const pair = invertedPair(list);
  return list.map((mk) => {
    const out = [];
    if (mk.low != null && mk.high != null && mk.low > mk.high) out.push("the range is the wrong way round (low is above high).");
    if (mk.high > 0 && mk.value > mk.high * EXTREME_FACTOR) out.push("the value is far above its range. A decimal point or unit may be wrong.");
    if (mk.low > 0 && mk.value < mk.low / EXTREME_FACTOR) out.push("the value is far below its range. A decimal point or unit may be wrong.");
    if (markerInfo(mk.key)?.derived) {
      const from = FROM[mk.key]?.(list);
      if (from && from[0] > 0 && !close(mk.value, from[0])) out.push(`it does not match your ${from[1]} (that would give about ${round(from[0])}).`);
      const p = PLAUSIBLE_UPPER[mk.key];
      if (p && mk.high != null && ((p.max != null && mk.high > p.max) || (p.min != null && mk.high < p.min))) out.push("the printed range does not look like it belongs to this ratio's direction.");
      if (pair && (mk === pair[0] || mk === pair[1])) out.push("it looks like the same ratio twice, inverted.");
    }
    return out;
  });
}

/**
 * Paste-time clean up: when LDL/HDL and HDL/LDL are both there and are inverses of each other, keep only the standard LDL/HDL one.
 * -> { markers, warnings }.
 */
export function reconcileRatios(markers) {
  const pair = invertedPair(markers);
  if (!pair) return { markers, warnings: [] };
  const drop = pair[1]; // the HDL/LDL copy
  return { markers: markers.filter((m) => m !== drop), warnings: [`${drop.name} and ${pair[0].name} look like the same ratio twice, inverted. Kept ${pair[0].name} only.`] };
}
