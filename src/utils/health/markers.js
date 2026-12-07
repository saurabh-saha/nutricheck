// Lab markers: the catalogue, reading ranges and flags, cleaning what the AI extracted, and trends.
// Pure (no Firebase, no browser): the Netlify function and the tests use it too.

const m = (key, name, unit, group, aliases = []) => ({ key, name, unit, group, aliases });

// Only markers a food rule or a target uses need to be here; anything else is kept as "other:<slug>".
export const CATALOGUE = [
  m("hemoglobin", "Haemoglobin", "g/dL", "Blood count", ["hemoglobin", "haemoglobin", "hb", "hgb"]),
  m("ferritin", "Ferritin", "ng/mL", "Iron", ["ferritin", "serum ferritin"]),
  m("iron", "Iron", "µg/dL", "Iron", ["iron", "serum iron"]),
  m("tibc", "TIBC", "µg/dL", "Iron", ["tibc", "total iron binding capacity"]),
  m("transferrin_sat", "Transferrin saturation", "%", "Iron", ["transferrin saturation", "transferrin sat"]),
  m("mcv", "MCV", "fL", "Blood count", ["mcv"]),
  m("platelets", "Platelet count", "10^3/µL", "Blood count", ["platelet count", "platelets"]),
  m("hba1c", "HbA1c", "%", "Sugar", ["hba1c", "glycosylated haemoglobin", "glycosylated hemoglobin", "glycated haemoglobin", "hba1c glycosylated hemoglobin"]),
  m("glucose_fasting", "Fasting glucose", "mg/dL", "Sugar", ["glucose fasting", "fasting glucose", "fasting blood sugar", "fbs", "blood sugar fasting", "fasting plasma glucose"]),
  m("total_cholesterol", "Total cholesterol", "mg/dL", "Lipids", ["total cholesterol", "cholesterol total", "cholesterol"]),
  m("ldl", "LDL cholesterol", "mg/dL", "Lipids", ["ldl cholesterol", "ldl", "ldl c", "ldl direct"]),
  m("hdl", "HDL cholesterol", "mg/dL", "Lipids", ["hdl cholesterol", "hdl", "hdl c"]),
  m("triglycerides", "Triglycerides", "mg/dL", "Lipids", ["triglycerides", "triglyceride", "tg"]),
  m("vldl", "VLDL cholesterol", "mg/dL", "Lipids", ["vldl cholesterol", "v l d l cholesterol", "vldl"]),
  m("non_hdl", "Non-HDL cholesterol", "mg/dL", "Lipids", ["non hdl cholesterol", "non hdl"]),
  m("uric_acid", "Uric acid", "mg/dL", "Kidney", ["uric acid", "serum uric acid"]),
  m("creatinine", "Creatinine", "mg/dL", "Kidney", ["creatinine", "serum creatinine"]),
  m("urea", "Urea", "mg/dL", "Kidney", ["blood urea", "urea"]),
  m("sgpt", "ALT (SGPT)", "U/L", "Liver", ["sgpt alt", "sgpt", "alt", "alanine transaminase", "alanine aminotransferase"]),
  m("sgot", "AST (SGOT)", "U/L", "Liver", ["sgot ast", "sgot", "ast", "aspartate transaminase", "aspartate aminotransferase"]),
  m("bilirubin_total", "Bilirubin (total)", "mg/dL", "Liver", ["bilirubin total", "total bilirubin"]),
  m("albumin", "Albumin", "g/dL", "Liver", ["albumin", "serum albumin"]),
  m("vitamin_d", "Vitamin D", "ng/mL", "Vitamins", ["vitamin d", "25 oh vitamin d", "25 hydroxy vitamin d", "vitamin d 25 hydroxy", "vitamin d total", "25 oh vit d"]),
  m("vitamin_b12", "Vitamin B12", "pg/mL", "Vitamins", ["vitamin b12", "vitamin b 12", "b12", "cobalamin", "cyanocobalamin"]),
  m("folate", "Folate", "ng/mL", "Vitamins", ["folate", "folic acid", "vitamin b9"]),
  m("tsh", "TSH", "µIU/mL", "Thyroid", ["tsh", "thyroid stimulating hormone", "thyroid stimulating hormone ultrasensitive", "tsh ultrasensitive"]),
  m("t3", "Total T3", "ng/dL", "Thyroid", ["t3", "total t3", "triiodothyronine", "t3 total"]),
  m("t4", "Total T4", "µg/dL", "Thyroid", ["t4", "total t4", "thyroxine", "t4 total"]),
  m("calcium", "Calcium", "mg/dL", "Minerals", ["calcium", "serum calcium", "calcium total"]),
  m("sodium", "Sodium", "mmol/L", "Minerals", ["sodium", "serum sodium"]),
  m("potassium", "Potassium", "mmol/L", "Minerals", ["potassium", "serum potassium"]),
  m("magnesium", "Magnesium", "mg/dL", "Minerals", ["magnesium", "serum magnesium"]),
  m("esr", "ESR", "mm/hr", "Other", ["esr", "erythrocyte sedimentation rate"]),
];

const BY_KEY = Object.fromEntries(CATALOGUE.map((c) => [c.key, c]));
export const markerInfo = (key) => BY_KEY[key] || null;

const norm = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
const ALIASES = new Map();
for (const c of CATALOGUE) for (const a of [c.name, ...c.aliases]) ALIASES.set(norm(a), c.key);

/** Catalogue key for a lab's marker name, or "other:<slug>". */
export function keyFor(name) {
  const n = norm(name);
  if (ALIASES.has(n)) return ALIASES.get(n);
  const slug = n.replace(/ /g, "-").slice(0, 40);
  return `other:${slug || "unknown"}`;
}

const num = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const t = v.replace(/,/g, "").trim();
  if (!/^[-+]?\d*\.?\d+$/.test(t)) return null; // "<0.5" or "Absent" is not a number we can trend
  return Number(t);
};

/** "13.0 - 17.0" -> {low:13, high:17}; "<5.7" -> {low:null, high:5.7}; "> 13" -> {low:13, high:null}; anything else -> both null. */
export function parseRange(text) {
  const t = String(text ?? "").replace(/,/g, "").replace(/[–—]/g, "-").trim();
  let r = t.match(/^(-?\d*\.?\d+)\s*-\s*(-?\d*\.?\d+)$/);
  if (r) return { low: Number(r[1]), high: Number(r[2]) };
  r = t.match(/^(?:<|<=|≤|up to|upto)\s*(-?\d*\.?\d+)$/i);
  if (r) return { low: null, high: Number(r[1]) };
  r = t.match(/^(?:>|>=|≥)\s*(-?\d*\.?\d+)$/);
  if (r) return { low: Number(r[1]), high: null };
  return { low: null, high: null };
}

/** "low" | "normal" | "high", or "unknown" when there is no range. */
export function flagOf(value, low, high) {
  if (!Number.isFinite(value) || (low == null && high == null)) return "unknown";
  if (low != null && value < low) return "low";
  if (high != null && value > high) return "high";
  return "normal";
}

/** How far outside the range, as a fraction of the nearest limit (0 when inside or unknown). */
export function deviation(marker) {
  const { value, low, high } = marker;
  if (low != null && value < low && low !== 0) return (low - value) / Math.abs(low);
  if (high != null && value > high && high !== 0) return (value - high) / Math.abs(high);
  return 0;
}

const cleanText = (v, max) => String(v ?? "").replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/\s+/g, " ").split("").filter((c) => c.charCodeAt(0) >= 32).join("").replace(/\s+/g, " ").trim().slice(0, max);
const rangeEnd = (v) => (v == null || v === "" ? null : num(v));
export const MAX_MARKERS = 150;

/** One marker as the review sheet and Firestore hold it. Returns null when it has no usable name or number. */
export function cleanMarker(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = cleanText(raw.name, 60);
  const value = num(raw.value);
  if (!name || value == null) return null;
  let low = rangeEnd(raw.low), high = rangeEnd(raw.high);
  if (low == null && high == null && typeof raw.range === "string") ({ low, high } = parseRange(raw.range));
  const key = keyFor(name);
  const info = markerInfo(key);
  const unit = cleanText(raw.unit, 16) || info?.unit || "";
  const out = { key, name: info?.name || name, value, unit, low, high, flag: flagOf(value, low, high) };
  if (Number.isInteger(raw.page) && raw.page > 0 && raw.page < 1000) out.page = raw.page; // the report page it came from, for the review sheet
  return out;
}

/** Recompute the flag after the user edited a value or range. */
export const withFlag = (marker) => ({ ...marker, flag: flagOf(marker.value, marker.low, marker.high) });

export const validDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/**
 * Whatever the AI returned (an object or a JSON string) -> { date, lab, markers } with clean markers, or null if there is nothing usable.
 * Patient details are not read: only the fields below are kept.
 */
export function sanitizeExtraction(raw, { allowEmpty = false } = {}) {
  let data = raw;
  if (typeof raw === "string") { try { data = JSON.parse(raw); } catch { return null; } }
  if (Array.isArray(data)) data = { markers: data };
  if (!data || typeof data !== "object" || !Array.isArray(data.markers)) return null;
  const seen = new Set();
  const markers = [];
  for (const r of data.markers) {
    const c = cleanMarker(r);
    if (!c) continue;
    if (!c.key.startsWith("other:")) { if (seen.has(c.key)) continue; seen.add(c.key); }
    markers.push(c);
    if (markers.length >= MAX_MARKERS) break;
  }
  if (!markers.length && !allowEmpty) return null;
  return { date: validDate(data.reportDate) ? data.reportDate : null, lab: cleanText(data.lab, 60) || null, markers };
}

/** Values of one marker across reports, oldest first: [{ date, value, flag }], and the change since the previous report. */
export function trendOf(reports, key) {
  const points = [];
  for (const r of reports || []) {
    const mk = (r.markers || []).find((x) => x.key === key);
    if (mk && Number.isFinite(mk.value) && r.date) points.push({ date: r.date, value: mk.value, flag: mk.flag });
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  const n = points.length;
  const change = n > 1 ? points[n - 1].value - points[n - 2].value : null;
  const direction = change == null ? null : Math.abs(change) < 1e-9 ? "same" : change > 0 ? "up" : "down";
  return { points, change, direction };
}

/** The latest value of each marker across all reports (newest report wins). */
export function latestMarkers(reports) {
  const sorted = [...(reports || [])].filter((r) => r.date).sort((a, b) => b.date.localeCompare(a.date));
  const out = new Map();
  for (const r of sorted) for (const mk of r.markers || []) if (!out.has(mk.key)) out.set(mk.key, { ...mk, date: r.date });
  return [...out.values()];
}

/** A marker name in the middle of a sentence: "ferritin", but "LDL cholesterol" and "HbA1c" keep their capitals. */
export const inSentence = (name) => (/^[A-Z]{2,}|^[A-Za-z]+[0-9]/.test(name) || /^Hb[A-Z]/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/**
 * Markers from several chunks (in page order) -> one list without repeats. The same marker (or, for markers we do not know,
 * the same name and value) printed twice keeps its first copy, so a value repeated in a summary page is not listed twice.
 */
export function mergeMarkers(lists) {
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const m of list || []) {
      const id = m.key.startsWith("other:") ? `${m.key}|${m.value}` : m.key;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(m);
    }
  }
  return out;
}

/** The date most chunks agree on (ties go to the earliest chunk), or null. */
export function pickDate(dates) {
  const counts = new Map();
  for (const d of dates) if (validDate(d)) counts.set(d, (counts.get(d) || 0) + 1);
  let best = null;
  for (const [d, n] of counts) if (best == null || n > counts.get(best)) best = d;
  return best;
}
