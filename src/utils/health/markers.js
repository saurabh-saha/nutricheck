// Lab markers: the catalogue, reading ranges and flags, cleaning what the AI extracted, and trends.
// Pure (no Firebase, no browser): the Netlify function and the tests use it too.

const m = (key, name, unit, group, aliases = [], extra = {}) => ({ key, name, unit, group, aliases, ...extra });

// Only markers a food rule or a target uses need to be here; anything else is kept as "other:<slug>".
export const CATALOGUE = [
  // ---- Blood count
  m("hemoglobin", "Haemoglobin", "g/dL", "Blood count", ["hemoglobin", "haemoglobin", "hb", "hgb"]),
  m("rbc", "RBC count", "10^6/µL", "Blood count", ["rbc count", "rbc", "red blood cell count", "red cell count", "total rbc count"]),
  m("pcv", "PCV (haematocrit)", "%", "Blood count", ["pcv", "hematocrit", "haematocrit", "hct", "packed cell volume"]),
  m("mcv", "MCV", "fL", "Blood count", ["mcv"]),
  m("mch", "MCH", "pg", "Blood count", ["mch"]),
  m("mchc", "MCHC", "g/dL", "Blood count", ["mchc"]),
  m("rdw_cv", "RDW-CV", "%", "Blood count", ["rdw cv", "rdw", "rdw (cv)"]),
  m("rdw_sd", "RDW-SD", "fL", "Blood count", ["rdw sd"]),
  m("wbc", "WBC count", "10^3/µL", "Blood count", ["wbc", "wbc count", "tlc", "total leucocyte count", "total leukocyte count", "total wbc count"]),
  m("neutrophils", "Neutrophils", "%", "Blood count", ["neutrophils", "neutrophil"]),
  m("lymphocytes", "Lymphocytes", "%", "Blood count", ["lymphocytes", "lymphocyte"]),
  m("monocytes", "Monocytes", "%", "Blood count", ["monocytes", "monocyte"]),
  m("eosinophils", "Eosinophils", "%", "Blood count", ["eosinophils", "eosinophil"]),
  m("basophils", "Basophils", "%", "Blood count", ["basophils", "basophil"]),
  m("abs_neutrophils", "Absolute neutrophils", "10^3/µL", "Blood count", ["absolute neutrophils count", "absolute neutrophils", "abs neutrophils"]),
  m("abs_lymphocytes", "Absolute lymphocytes", "10^3/µL", "Blood count", ["absolute lymphocytes count", "absolute lymphocytes", "abs lymphocytes"]),
  m("abs_monocytes", "Absolute monocytes", "10^3/µL", "Blood count", ["absolute monocytes count", "absolute monocytes", "abs monocytes"]),
  m("abs_eosinophils", "Absolute eosinophils", "10^3/µL", "Blood count", ["absolute eosinophils count", "absolute eosinophils", "abs eosinophils"]),
  m("abs_basophils", "Absolute basophils", "10^3/µL", "Blood count", ["absolute basophils count", "absolute basophils", "abs basophils"]),
  m("platelets", "Platelet count", "10^3/µL", "Blood count", ["platelet count", "platelets", "plt"]),
  m("mpv", "MPV", "fL", "Blood count", ["mpv", "mean platelet volume", "mean platelet volume mpv"]),
  m("pdw", "PDW", "fL", "Blood count", ["pdw", "platelet distribution width"]),
  m("plcr", "P-LCR", "%", "Blood count", ["p lcr", "plcr", "platelet large cell ratio"]),
  m("plcc", "P-LCC", "10^9/L", "Blood count", ["p lcc", "plcc", "platelet large cell count"]),
  m("pct", "PCT", "%", "Blood count", ["pct", "plateletcrit"]),
  // ---- Iron studies
  m("ferritin", "Ferritin", "ng/mL", "Iron studies", ["ferritin", "serum ferritin"]),
  m("iron", "Iron", "µg/dL", "Iron studies", ["iron", "serum iron"]),
  m("tibc", "TIBC", "µg/dL", "Iron studies", ["tibc", "total iron binding capacity", "tibc total iron binding capacity"]),
  m("uibc", "UIBC", "µg/dL", "Iron studies", ["uibc", "unsaturated iron binding capacity"]),
  m("transferrin_sat", "Transferrin saturation", "%", "Iron studies", ["transferrin saturation", "transferrin sat"]),
  // ---- Blood sugar
  m("hba1c", "HbA1c", "%", "Blood sugar", ["hba1c", "glycosylated haemoglobin", "glycosylated hemoglobin", "glycated haemoglobin", "hba1c glycosylated hemoglobin", "glycosylated hemoglobin hba1c"]),
  m("eag", "Estimated average glucose", "mg/dL", "Blood sugar", ["estimated average glucose", "eag", "average glucose"]),
  m("glucose_fasting", "Fasting glucose", "mg/dL", "Blood sugar", ["glucose fasting", "fasting glucose", "fasting blood sugar", "fbs", "blood sugar fasting", "fasting plasma glucose"]),
  m("glucose_pp", "Post-meal glucose", "mg/dL", "Blood sugar", ["glucose pp", "post prandial glucose", "postprandial glucose", "ppbs", "glucose post prandial", "blood sugar pp"]),
  m("insulin_fasting", "Fasting insulin", "µIU/mL", "Blood sugar", ["insulin fasting", "fasting insulin", "insulin"]),
  // ---- Cholesterol and lipids
  m("total_cholesterol", "Total cholesterol", "mg/dL", "Cholesterol and lipids", ["total cholesterol", "cholesterol total", "cholesterol"]),
  m("ldl", "LDL cholesterol", "mg/dL", "Cholesterol and lipids", ["ldl cholesterol", "ldl", "ldl c", "ldl direct"]),
  m("hdl", "HDL cholesterol", "mg/dL", "Cholesterol and lipids", ["hdl cholesterol", "hdl", "hdl c"]),
  m("triglycerides", "Triglycerides", "mg/dL", "Cholesterol and lipids", ["triglycerides", "triglyceride", "tg"]),
  m("vldl", "VLDL cholesterol", "mg/dL", "Cholesterol and lipids", ["vldl cholesterol", "v l d l cholesterol", "vldl"]),
  m("non_hdl", "Non-HDL cholesterol", "mg/dL", "Cholesterol and lipids", ["non hdl cholesterol", "non hdl"]),
  // Derived ratios: calculated by the lab from other markers. They never raise a severe notice (see severity.js).
  m("ldl_hdl_ratio", "LDL/HDL ratio", "", "Cholesterol and lipids", ["ldl hdl ratio", "ldl hdl", "ldl/hdl"], { derived: true }),
  m("hdl_ldl_ratio", "HDL/LDL ratio", "", "Cholesterol and lipids", ["hdl ldl ratio", "hdl ldl", "hdl/ldl"], { derived: true }),
  m("chol_hdl_ratio", "Cholesterol/HDL ratio", "", "Cholesterol and lipids", ["chol hdl ratio", "total cholesterol hdl ratio", "cholesterol hdl ratio", "tc hdl ratio", "chol/hdl ratio"], { derived: true }),
  // ---- Liver
  m("sgpt", "ALT (SGPT)", "U/L", "Liver", ["sgpt alt", "sgpt", "alt", "alanine transaminase", "alanine aminotransferase"]),
  m("sgot", "AST (SGOT)", "U/L", "Liver", ["sgot ast", "sgot", "ast", "aspartate transaminase", "aspartate aminotransferase"]),
  m("ast_alt_ratio", "AST/ALT ratio", "", "Liver", ["sgot sgpt ratio", "ast alt ratio", "sgot/sgpt ratio"], { derived: true }),
  m("alp", "Alkaline phosphatase", "U/L", "Liver", ["alkaline phosphatase", "alp", "alk phos"]),
  m("ggt", "GGT", "U/L", "Liver", ["ggt", "gamma gt", "gamma glutamyl transferase", "gamma glutamyl transpeptidase"]),
  m("bilirubin_total", "Bilirubin (total)", "mg/dL", "Liver", ["bilirubin total", "total bilirubin"]),
  m("bilirubin_direct", "Bilirubin (direct)", "mg/dL", "Liver", ["bilirubin direct", "direct bilirubin", "conjugated bilirubin"]),
  m("bilirubin_indirect", "Bilirubin (indirect)", "mg/dL", "Liver", ["bilirubin indirect", "indirect bilirubin", "unconjugated bilirubin"]),
  m("total_protein", "Total protein", "g/dL", "Liver", ["total protein", "protein total", "serum protein"]),
  m("albumin", "Albumin", "g/dL", "Liver", ["albumin", "serum albumin"]),
  m("globulin", "Globulin", "g/dL", "Liver", ["globulin", "serum globulin"]),
  m("ag_ratio", "A/G ratio", "", "Liver", ["a g ratio", "albumin globulin ratio", "albumin/globulin ratio"], { derived: true }),
  // ---- Kidney
  m("creatinine", "Creatinine", "mg/dL", "Kidney", ["creatinine", "serum creatinine"]),
  m("urea", "Urea", "mg/dL", "Kidney", ["blood urea", "urea"]),
  m("bun", "BUN", "mg/dL", "Kidney", ["bun", "blood urea nitrogen"]),
  m("bun_creat_ratio", "BUN/creatinine ratio", "", "Kidney", ["bun creatinine ratio", "bun/creatinine ratio"], { derived: true }),
  m("urea_creat_ratio", "Urea/creatinine ratio", "", "Kidney", ["urea creatinine ratio", "urea/creatinine ratio"], { derived: true }),
  m("egfr", "eGFR", "mL/min/1.73m²", "Kidney", ["egfr", "estimated gfr", "glomerular filtration rate"]),
  m("uric_acid", "Uric acid", "mg/dL", "Kidney", ["uric acid", "serum uric acid"]),
  // ---- Thyroid
  m("tsh", "TSH", "µIU/mL", "Thyroid", ["tsh", "thyroid stimulating hormone", "thyroid stimulating hormone ultrasensitive", "tsh ultrasensitive"]),
  m("t3", "Total T3", "ng/dL", "Thyroid", ["t3", "total t3", "triiodothyronine", "t3 total"]),
  m("t4", "Total T4", "µg/dL", "Thyroid", ["t4", "total t4", "thyroxine", "t4 total"]),
  m("ft3", "Free T3", "pg/mL", "Thyroid", ["ft3", "free t3", "free triiodothyronine"]),
  m("ft4", "Free T4", "ng/dL", "Thyroid", ["ft4", "free t4", "free thyroxine"]),
  // ---- Vitamins
  m("vitamin_d", "Vitamin D", "ng/mL", "Vitamins", ["vitamin d", "25 oh vitamin d", "25 hydroxy vitamin d", "vitamin d 25 hydroxy", "vitamin d total", "25 oh vit d"]),
  m("vitamin_b12", "Vitamin B12", "pg/mL", "Vitamins", ["vitamin b12", "vitamin b 12", "b12", "cobalamin", "cyanocobalamin"]),
  m("folate", "Folate", "ng/mL", "Vitamins", ["folate", "folic acid", "vitamin b9"]),
  // ---- Electrolytes and minerals
  m("calcium", "Calcium", "mg/dL", "Electrolytes and minerals", ["calcium", "serum calcium", "calcium total"]),
  m("sodium", "Sodium", "mmol/L", "Electrolytes and minerals", ["sodium", "serum sodium"]),
  m("potassium", "Potassium", "mmol/L", "Electrolytes and minerals", ["potassium", "serum potassium"]),
  m("chloride", "Chloride", "mmol/L", "Electrolytes and minerals", ["chloride", "serum chloride"]),
  m("magnesium", "Magnesium", "mg/dL", "Electrolytes and minerals", ["magnesium", "serum magnesium"]),
  m("phosphorus", "Phosphorus", "mg/dL", "Electrolytes and minerals", ["phosphorus", "phosphate", "inorganic phosphorus"]),
  // ---- Inflammation
  m("crp", "CRP", "mg/L", "Inflammation", ["crp", "c reactive protein"]),
  m("hscrp", "hs-CRP", "mg/L", "Inflammation", ["hs crp", "hscrp", "high sensitivity c reactive protein", "high sensitivity crp"]),
  m("esr", "ESR", "mm/hr", "Inflammation", ["esr", "erythrocyte sedimentation rate", "esr erythrocyte sedimentation rate"]),
  m("homocysteine", "Homocysteine", "µmol/L", "Inflammation", ["homocysteine"]),
  // ---- Urine
  m("urine_ph", "Urine pH", "", "Urine", ["urine ph", "ph"]),
  m("urine_sg", "Urine specific gravity", "", "Urine", ["specific gravity", "urine specific gravity", "sp gravity"]),
  // ---- Hormones
  m("testosterone", "Testosterone", "ng/dL", "Hormones", ["testosterone", "total testosterone"]),
  m("cortisol", "Cortisol", "µg/dL", "Hormones", ["cortisol", "serum cortisol"]),
  m("prolactin", "Prolactin", "ng/mL", "Hormones", ["prolactin"]),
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
  let low = rangeEnd(raw.low ?? raw.refLow), high = rangeEnd(raw.high ?? raw.refHigh); // the prompt's schema says refLow / refHigh
  if (low == null && high == null && typeof raw.range === "string") ({ low, high } = parseRange(raw.range));
  const key = keyFor(name);
  const info = markerInfo(key);
  const unit = cleanText(raw.unit, 16) || info?.unit || "";
  return { key, name: info?.name || name, value, unit, low, high, flag: flagOf(value, low, high) };
}

/** Recompute the flag after the user edited a value or range. */
export const withFlag = (marker) => ({ ...marker, flag: flagOf(marker.value, marker.low, marker.high) });

export const validDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/**
 * A parsed object, array or JSON string -> { date, lab, markers } with clean markers, or null if there is nothing usable.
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
  return { date: validDate(data.date) ? data.date : validDate(data.reportDate) ? data.reportDate : null, lab: cleanText(data.lab, 60) || null, markers };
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
  for (const r of sorted) for (const mk of r.markers || []) if (!out.has(mk.key)) out.set(mk.key, { ...mk, date: r.date, reportId: r.id });
  return [...out.values()];
}

/** A marker name in the middle of a sentence: "ferritin", but "LDL cholesterol" and "HbA1c" keep their capitals. */
export const inSentence = (name) => (/^[A-Z]{2,}|^[A-Za-z]+[0-9]/.test(name) || /^Hb[A-Z]/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));
