// The food rule table: marker + direction -> food focus, with the reason shown to the person.
// Deterministic and readable on purpose. General wellness information: no diagnosis, no treatment, no doses.
import { flagOf, markerInfo, inSentence } from "./markers.js";
import { severityOf } from "./severity.js";
import { consistencyIssues } from "./consistency.js";
import { splitResults } from "./results.js";

export const DISCLAIMER = "General wellness information, not medical advice. Talk to your doctor about your results.";

const r = (id, marker, dir, title, focus, easeOff, note = "") => ({ id, marker, dir, title, focus, easeOff, note });

// `focus`: food tags to eat more of. `easeOff`: tags to go easier on (see foodTags.js).
export const RULES = [
  r("ferritin-low", "ferritin", "low", "Iron-rich foods", ["iron", "vitC"], [], "Have a vitamin C food (lemon, amla, guava) with iron-rich meals. Tea and coffee between meals rather than with them."),
  r("iron-low", "iron", "low", "Iron-rich foods", ["iron", "vitC"], [], "Have a vitamin C food (lemon, amla, guava) with iron-rich meals. Tea and coffee between meals rather than with them."),
  r("hemoglobin-low", "hemoglobin", "low", "Iron, folate and B12 foods", ["iron", "vitC", "folate", "b12"], [], "Low haemoglobin has many causes. Your doctor can tell which one applies to you."),
  r("ldl-high", "ldl", "high", "More fibre, less saturated fat", ["fibre", "omega3"], ["satFat", "fried"], "Swap ghee, butter and fried snacks for dal, vegetables, oats and nuts."),
  r("cholesterol-high", "total_cholesterol", "high", "More fibre, less saturated fat", ["fibre", "omega3"], ["satFat", "fried"], "Swap ghee, butter and fried snacks for dal, vegetables, oats and nuts."),
  r("non-hdl-high", "non_hdl", "high", "More fibre, less saturated fat", ["fibre", "omega3"], ["satFat", "fried"], "Swap ghee, butter and fried snacks for dal, vegetables, oats and nuts."),
  r("triglycerides-high", "triglycerides", "high", "Less sugar and refined carbs", ["fibre", "omega3"], ["addedSugar", "highGI", "fried"], "Sweets, sugary drinks and white flour foods raise it the most."),
  r("hdl-low", "hdl", "low", "Healthier fats", ["omega3", "fibre"], ["fried", "satFat"], "Regular movement helps this one as much as food."),
  r("hba1c-high", "hba1c", "high", "Lower glycaemic load", ["lowGI", "fibre", "protein"], ["addedSugar", "highGI"], "Pair carbs with dal, curd, paneer or vegetables, and keep rice and roti portions steady."),
  r("glucose-high", "glucose_fasting", "high", "Lower glycaemic load", ["lowGI", "fibre", "protein"], ["addedSugar", "highGI"], "Pair carbs with dal, curd, paneer or vegetables, and keep rice and roti portions steady."),
  r("vitd-low", "vitamin_d", "low", "Vitamin D foods", ["vitD", "calcium"], [], "Few foods have much vitamin D. Sunlight and your doctor's advice matter more than food here."),
  r("b12-low", "vitamin_b12", "low", "Vitamin B12 foods", ["b12"], [], "B12 comes from milk, curd, paneer, eggs, fish and meat. If you eat none of these, ask your doctor."),
  r("folate-low", "folate", "low", "Folate foods", ["folate"], [], "Dal, rajma, chole and leafy greens are good sources."),
  r("uric-high", "uric_acid", "high", "Easier on purines", ["dairy"], ["purine", "addedSugar"], "Drink plenty of water. Alcohol (beer especially) and sweet drinks tend to push it up."),
  r("calcium-low", "calcium", "low", "Calcium foods", ["calcium"], [], "Low calcium in a blood test needs a doctor to look at it."),
  r("alt-high", "sgpt", "high", "Lighter on fried and sugary food", ["fibre"], ["fried", "addedSugar", "satFat"], "Alcohol is the biggest food-side factor for liver numbers."),
  r("ast-high", "sgot", "high", "Lighter on fried and sugary food", ["fibre"], ["fried", "addedSugar", "satFat"], "Alcohol is the biggest food-side factor for liver numbers."),
  r("tsh-high", "tsh", "high", "Thyroid: ask your doctor", [], [], "Food does not fix a thyroid result. Avoid supplements or big diet changes for it unless your doctor says so."),
  r("tsh-low", "tsh", "low", "Thyroid: ask your doctor", [], [], "Food does not fix a thyroid result. Avoid supplements or big diet changes for it unless your doctor says so."),
  r("creatinine-high", "creatinine", "high", "Kidney numbers: ask your doctor", [], [], "Do not change how much protein, salt or potassium you eat for this without your doctor's advice."),
  r("urea-high", "urea", "high", "Kidney numbers: ask your doctor", [], [], "Do not change how much protein, salt or potassium you eat for this without your doctor's advice."),
];

const FOOD_KEYS = new Set(RULES.map((r) => r.marker));
/** Does this marker have a food angle (a rule uses it)? Blood-count items such as platelets do not. */
export const hasFoodAngle = (key) => FOOD_KEYS.has(key);

const label = (key) => markerInfo(key)?.name || key;

const rangeText = (marker) => (marker.low != null && marker.high != null ? `usual ${marker.low} to ${marker.high}` : marker.high != null ? `usual up to ${marker.high}` : marker.low != null ? `usual from ${marker.low}` : "");
const valueText = (marker) => `${marker.value}${marker.unit ? ` ${marker.unit}` : ""}${rangeText(marker) ? `; ${rangeText(marker)}` : ""}`;

/** "Because your ferritin is low (12 ng/mL; usual 30 to 400)." */
export function whyLine(rule, marker) {
  return `Because your ${inSentence(label(rule.marker))} is ${rule.dir === "low" ? "low" : "high"} (${valueText(marker)}).`;
}

/**
 * A notice for one marker, or null. `issues` are the problems consistency.js found with it.
 * With any issue the notice is "check" (amber, no alarm, whatever the value): it asks the person to check the value. Otherwise red
 * ("severe") only for clearly severe values by explicit per-marker limits, amber ("mention") for a moderate miss. All name the marker.
 */
export function noticeFor(marker, issues = []) {
  const name = inSentence(marker.name || label(marker.key));
  const { level, direction } = severityOf(marker);
  if (issues.length && (level !== "none" || markerInfo(marker.key)?.derived)) return { level: "check", marker, issues, text: `Check your ${name} (${valueText(marker)}): ${issues[0]} It is not used for any warning until it looks right.` };
  if (level === "none") return null;
  if (level === "severe") return { level, marker, text: `Your ${name} is well outside the usual range (${valueText(marker)}). Please talk to a doctor soon; food alone is not the answer.` };
  return { level, marker, text: `Your ${name} is ${direction} (${valueText(marker)}). Worth mentioning to your doctor at your next visit.` };
}

const ORDER = { severe: 0, check: 1, mention: 2 };
/** Notices for every marker (not only those with a food rule): severe first, then "check this value", then "worth mentioning". */
export function noticesFor(markers) {
  const issues = consistencyIssues(markers);
  return (markers || []).map((m, i) => noticeFor(m, issues[i])).filter(Boolean).sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

/**
 * markers (the latest of each, see latestMarkers) -> { items, cards, notices, seeDoctor }.
 * items: one per rule that fires, [{ rule, marker, why, focus, easeOff, note, severity }]  (used to flag foods).
 * cards: rules with the same title and food focus merged into ONE card: { id, title, focus, easeOff, notes, reasons: [{ why, marker, severity }] }.
 * notices: see noticesFor. seeDoctor: true when any notice is severe.
 */
export function guidanceFor(markers) {
  const items = [];
  for (const rule of RULES) {
    const marker = (markers || []).find((m) => m.key === rule.marker);
    if (!marker) continue;
    const flag = flagOf(marker.value, marker.low, marker.high); // never trust a stored flag over the numbers
    if (flag !== rule.dir) continue;
    items.push({ rule, marker, why: whyLine(rule, marker), focus: rule.focus, easeOff: rule.easeOff, note: rule.note, severity: severityOf(marker).level });
  }
  const cards = [];
  for (const i of items) {
    const id = `${i.rule.title}|${i.focus.join(",")}|${i.easeOff.join(",")}`;
    let card = cards.find((c) => c.id === id);
    if (!card) { card = { id, title: i.rule.title, focus: i.focus, easeOff: i.easeOff, notes: [], reasons: [] }; cards.push(card); }
    if (i.note && !card.notes.includes(i.note)) card.notes.push(i.note);
    card.reasons.push({ why: i.why, marker: i.marker, dir: i.rule.dir, severity: i.severity });
  }
  const notices = noticesFor(markers);
  // Notices that belong in a FOOD sheet: a marker with a food angle, or anything clearly severe (never hide that).
  const foodNotices = notices.filter((n) => n.level === "severe" || hasFoodAngle(n.marker.key));
  return { items, cards, notices, foodNotices, results: splitResults(notices, hasFoodAngle), seeDoctor: notices.some((n) => n.level === "severe") };
}

/** All tags the guidance wants more of / less of. */
export function guidanceTags(guidance) {
  const focus = new Set(), easeOff = new Set();
  for (const i of guidance.items) { i.focus.forEach((t) => focus.add(t)); i.easeOff.forEach((t) => easeOff.add(t)); }
  return { focus, easeOff };
}

/**
 * How a food (its tags) sits with the guidance: { helps: [{ tag, why }], hurts: [{ tag, why }] }.
 * `why` is the first rule's "Because…" line that asked for that tag.
 */
export function flagsForTags(tags, guidance) {
  const helps = [], hurts = [];
  for (const t of tags) {
    const up = guidance.items.find((i) => i.focus.includes(t));
    const down = guidance.items.find((i) => i.easeOff.includes(t));
    if (up) helps.push({ tag: t, why: up.why });
    if (down) hurts.push({ tag: t, why: down.why });
  }
  return { helps, hurts };
}
