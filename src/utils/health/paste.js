// "Paste from your own assistant": the prompt the person copies, and a forgiving reader for what they paste back.
// Everything here runs on the device. No network, no AI of ours.
import { CATALOGUE, cleanMarker, parseRange, validDate, markerInfo, MAX_MARKERS } from "./markers.js";
import { consistencyIssues, reconcileRatios } from "./consistency.js";

export const MAX_PASTE_CHARS = 100_000;

export const SCHEMA = `{"date":"YYYY-MM-DD","lab":"","markers":[{"name":"","value":0,"unit":"","refLow":null,"refHigh":null,"flag":"low|normal|high|null"}],"skipped":[""]}`;

// The rules both the copy-paste prompt and our own model prompt follow (one place, so they cannot drift apart).
export const rulesBlock = () => {
  const names = CATALOGUE.map((c) => `${c.name} (${c.unit})`).join("; ");
  return `Reply with ONLY one JSON block, no other words, in exactly this shape:
${SCHEMA}

Rules:
- "date" is the date the sample was collected, as YYYY-MM-DD. Use "" if you cannot tell.
- "lab" is the lab's company name only, or "".
- One entry in "markers" per test result that has a NUMBER. "value" must be a number (5.3, not "5.3" and not "<5").
- Skip interpretation tables, notes and comments.
- A result that is not a plain number ("Absent", "Nil", "Trace", "<0.5", ">100") must NOT go in "markers" and must never be turned into a number. List each one in "skipped" as printed, for example "Urine protein: Absent" or "CRP: <0.5 mg/L". Use [] when there are none.
- Keep "unit" exactly as printed in the report.
- "refLow" and "refHigh" are the printed reference range limits as numbers. For "<5.7" use refLow null and refHigh 5.7. For ">13" use refLow 13 and refHigh null. Use null when there is no range.
- "flag" is the lab's own low/high mark ("low", "normal" or "high"), or null if none is printed.
- Do not convert units, guess values or add tests that are not in the report.
- Never include a patient name, phone, address, ID or doctor anywhere in the answer.
- For "name", use one of these names when the test is the same thing: ${names}. For any other test, use the name as printed.`;
};

/** The text to copy into ChatGPT (or any assistant) with the report. */
export function buildPrompt() {
  return `I will give you my lab report (pasted text or a PDF). Turn its test results into JSON.

Before you start: I have removed my name, phone number, address and patient ID from the report. Do not include any of those in your answer.

${rulesBlock()}`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Reading what was pasted

const stripFences = (t) => t.replace(/```[a-zA-Z]*\s*\n?/g, "").replace(/```/g, "");

// The first balanced {...} or [...] in the text that is valid JSON (chatter before and after is ignored).
function findJson(text) {
  for (let start = 0; start < text.length; start++) {
    const open = text[start];
    if (open !== "{" && open !== "[") continue;
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === "{" || c === "[") depth++;
      else if (c === "}" || c === "]") { depth--; if (depth === 0) { try { return JSON.parse(text.slice(start, i + 1)); } catch { break; } } }
    }
  }
  return null;
}

const toNumber = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const t = v.replace(/,/g, "").trim();
  return /^[-+]?\d*\.?\d+$/.test(t) ? Number(t) : null;
};
const limit = (v) => (v == null || v === "" ? null : toNumber(v));

// Units that mean the same thing (compared lower case, without spaces, µ as u).
const unitKey = (u) => String(u || "").toLowerCase().replace(/\s+/g, "").replace(/[µμ]/g, "u").replace("mcg", "ug");
const SAME_UNIT = [["ng/ml", "ug/l"], ["mg/dl", "mg/100ml"], ["g/dl", "g/100ml"], ["10^3/ul", "10^9/l", "thou/ul", "k/ul", "cells/cumm", "/cumm"], ["uiu/ml", "miu/l", "uiu/l"], ["pg/ml", "ng/l"], ["u/l", "iu/l"], ["mmol/l", "meq/l"], ["mm/hr", "mm/h", "mm/1sthour"]];
export function unitWarning(key, unit) {
  const info = markerInfo(key);
  if (!info || !unit) return null;
  const a = unitKey(unit), b = unitKey(info.unit);
  if (a === b || SAME_UNIT.some((g) => g.includes(a) && g.includes(b))) return null;
  return `${info.name}: the unit "${unit}" is not the usual "${info.unit}". Check it against your report.`;
}

function fromJson(data, errors) {
  const obj = Array.isArray(data) ? { markers: data } : data;
  if (!obj || typeof obj !== "object" || !Array.isArray(obj.markers)) { errors.push({ message: 'The JSON has no "markers" list.' }); return { markers: [] }; }
  const markers = [];
  obj.markers.forEach((r, i) => {
    const label = r && typeof r === "object" && r.name ? `Result ${i + 1} (${String(r.name).slice(0, 30)})` : `Result ${i + 1}`;
    if (!r || typeof r !== "object" || !String(r.name || "").trim()) { errors.push({ message: `${label}: no test name.` }); return; }
    const value = toNumber(r.value);
    if (value == null) { errors.push({ message: `${label}: could not read a number${r.value != null ? ` from "${String(r.value).slice(0, 20)}"` : ""}.` }); return; }
    let low = limit(r.refLow ?? r.low), high = limit(r.refHigh ?? r.high);
    if (low == null && high == null && typeof r.range === "string") ({ low, high } = parseRange(r.range));
    markers.push({ name: r.name, value, unit: r.unit, low, high });
  });
  const skipped = Array.isArray(obj.skipped) ? obj.skipped.filter((x) => typeof x === "string" && x.trim()).slice(0, 20) : [];
  return { markers, date: obj.date, lab: obj.lab, skipped };
}

const NAME_HEADS = ["name", "test", "marker", "test name", "parameter", "investigation"];
const hasHead = (cells, words) => cells.some((c) => words.includes(c.toLowerCase()));
const col = (head, words) => head.findIndex((c) => words.includes(c.toLowerCase()));

// Markdown / pipe tables. Returns rows, or null when the line is not part of a table.
function fromTable(lines, errors) {
  const rows = lines.map((l, i) => ({ i: i + 1, cells: l.split("|").map((c) => c.trim()) })).filter((r) => r.cells.length > 2 || r.cells.some(Boolean)).map((r) => ({ ...r, cells: r.cells.filter((_, j, a) => !(j === 0 && !a[0]) && !(j === a.length - 1 && !a[a.length - 1])) }));
  let head = null;
  const markers = [];
  for (const r of rows) {
    if (r.cells.every((c) => /^:?-{2,}:?$/.test(c))) continue; // |---|---|
    if (!head && hasHead(r.cells, NAME_HEADS)) { head = r.cells; continue; }
    const get = (words, pos) => (head ? r.cells[col(head, words)] : r.cells[pos]);
    const name = get(NAME_HEADS, 0);
    const rawValue = get(["value", "result", "values", "your value"], 1);
    const unit = get(["unit", "units"], 2);
    let range = get(["range", "reference", "reference range", "ref range", "normal range", "ref"], 3);
    let low = null, high = null;
    if (head && col(head, ["reflow", "ref low", "low"]) >= 0) low = limit(r.cells[col(head, ["reflow", "ref low", "low"])]);
    if (head && col(head, ["refhigh", "ref high", "high"]) >= 0) high = limit(r.cells[col(head, ["refhigh", "ref high", "high"])]);
    if (low == null && high == null && range) ({ low, high } = parseRange(range));
    const value = toNumber(String(rawValue ?? "").replace(/\*+/g, "").trim());
    if (!name) { errors.push({ line: r.i, message: `line ${r.i}: no test name.` }); continue; }
    if (value == null) { errors.push({ line: r.i, message: `line ${r.i}: could not read a number${rawValue ? ` from "${String(rawValue).slice(0, 20)}"` : ""}.` }); continue; }
    markers.push({ name: name.replace(/\*+/g, ""), value, unit, low, high });
  }
  return { markers };
}

// "Ferritin: 12 ng/mL (30 - 400)", "HbA1c - 5.3 % (<5.7)", "Hemoglobin 14.3 g/dL 13 - 17".
const LINE = /^[-*•\d.)\s]*([A-Za-z][A-Za-z0-9 ()/%.,'-]*?)(?:\s*[:=–—-]\s*|\s+)(-?\d+(?:[.,]\d+)?)\s*([^\s\d(<>[][^\s(<>[]*)?\s*(?:[([]\s*([^)\]]*?)\s*[)\]]|\s+([<>≤≥]?\s*-?\d[^A-Za-z]*))?\s*$/;
// Several results on one line ("Hemoglobin 11.2 g/dL (12-15)  Vitamin D 18 ng/mL (30-100)") are split after a closing range, or at ";".
const splitLine = (line) => line.split(/(?<=[)\]])\s+(?=[A-Za-z][^()[\]]*\d)|\s*;\s*/).filter((t) => t.trim());
function fromLines(lines, errors) {
  const markers = [];
  lines.flatMap((raw, idx) => splitLine(raw).map((t) => [t, idx])).forEach(([raw, idx]) => {
    const text = raw.trim();
    if (!text) return;
    const m = text.match(LINE);
    if (m) {
      const range = m[4] ?? m[5] ?? "";
      const { low, high } = parseRange(range.trim());
      markers.push({ name: m[1].trim(), value: Number(m[2].replace(",", ".")), unit: m[3] || "", low, high });
    } else if (/[:=|]\s*\S/.test(text) && /[A-Za-z]/.test(text)) {
      errors.push({ line: idx + 1, message: `line ${idx + 1}: could not read a number ("${text.slice(0, 40)}").` });
    }
  });
  return { markers };
}

/**
 * Whatever was pasted -> { markers, date, lab, errors:[{line?, message}], warnings:[string], format, empty }.
 * Reads the standard JSON first (fences and chatter around it are fine), then pipe tables, then "name: value unit (range)" lines.
 * Anything it cannot read is listed, never dropped silently.
 */
export function parsePaste(input) {
  const errors = [], warnings = [];
  const text = String(input ?? "").slice(0, MAX_PASTE_CHARS);
  if (!text.trim()) return { markers: [], date: null, lab: null, errors: [{ message: "There is nothing to read yet. Paste what your assistant gave you." }], warnings, format: null };

  const clean = stripFences(text);
  const json = findJson(clean);
  let format, found;
  if (json != null && (Array.isArray(json) || Array.isArray(json.markers))) { format = "json"; found = fromJson(json, errors); }
  else if (json != null) { format = "json"; found = fromJson(json, errors); }
  else {
    const lines = clean.split(/\r?\n/);
    if (lines.filter((l) => (l.match(/\|/g) || []).length >= 2).length >= 2) { format = "table"; found = fromTable(lines.filter((l) => l.includes("|")), errors); }
    else { format = "lines"; found = fromLines(lines, errors); }
  }

  const seen = new Set();
  const markers = [];
  for (const r of found.markers) {
    const c = cleanMarker(r);
    if (!c) { errors.push({ message: `${String(r.name).slice(0, 30)}: could not be read.` }); continue; }
    const id = c.key.startsWith("other:") ? `${c.key}|${c.value}` : c.key;
    if (seen.has(id)) { warnings.push(`${c.name} is listed twice. Kept the first one.`); continue; }
    seen.add(id);
    const w = unitWarning(c.key, c.unit);
    if (w) warnings.push(w);
    markers.push(c);
    if (markers.length >= MAX_MARKERS) { warnings.push(`Only the first ${MAX_MARKERS} results were kept.`); break; }
  }

  // The same ratio listed in both directions is one measurement: keep one. Then flag anything that does not add up.
  const reconciled = reconcileRatios(markers);
  markers.splice(0, markers.length, ...reconciled.markers);
  warnings.push(...reconciled.warnings);
  const issues = consistencyIssues(markers);
  markers.forEach((m, i) => { if (issues[i][0]) warnings.push(`Check ${m.name}: ${issues[i][0]}`); });

  // Results the assistant left out because they are not plain numbers: never silent.
  for (const sk of found.skipped || []) warnings.push(`Not added (not a plain number, add it by hand if you need it): ${sk.trim().slice(0, 60)}`);

  const date = validDate(found.date) ? found.date : null;
  if (markers.length && !date) warnings.push("No valid date found. Pick the date of the test in the next step.");
  if (!markers.length && !errors.length) errors.push({ message: "We found no results in that text. Without an assistant's help we only read the standard format from step 1." });
  return { markers, date, lab: typeof found.lab === "string" && found.lab.trim() ? found.lab.trim().slice(0, 60) : null, errors, warnings, format };
}

/** True when the on-device reader did not manage to read everything, so offering the AI makes sense. Never true for a clean read: no AI call then. */
export const needsAi = (r) => Boolean(r) && !(r.markers.length > 0 && r.errors.length === 0);
