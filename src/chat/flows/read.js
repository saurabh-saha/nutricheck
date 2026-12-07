// Offline readers: the small regex helpers the rules parser (and the flows' `read` hints) share. A model parser
// does not use these. Pure.
export const num = (s) => { const n = Number(String(s).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const N = "(\\d+(?:[.,]\\d+)?)";

/** Words people use for yes / no / skip / "change something". */
export function flagsOf(text) {
  const t = String(text || "").toLowerCase().trim();
  const yes = /^(yes|yeah|yep|yup|ok|okay|sure|correct|right|looks (right|good)|that'?s (right|correct)|all good|good|fine|perfect|add (another|more)|another|more|one more)\b/.test(t) || /\b(another|one more|add another)\b/.test(t) && !/^no\b/.test(t);
  const no = /^(no|nope|nah|that'?s all|thats all|done|finished|nothing( else)?|no more|that'?s it|all done)\b/.test(t);
  const skip = /^\s*(skip|skip it|don'?t know|dont know|not sure|no idea|idk|unknown|n\/a)\b/.test(t);
  const change = /\b(change|something|off|wrong|edit|fix|not (right|correct)|incorrect|mistake)\b/.test(t) && !yes;
  return { yes: yes && !no, no, skip, change };
}

/** kg figures in the text, with what they are attached to. */
export const kgFigures = (t) => [...String(t).matchAll(new RegExp(`${N}\\s*(?:kgs?|kilos?|kilograms?)\\b`, "gi"))].map((m) => num(m[1]));

/** A bare number or "N reps" from a reply to a reps question. */
export function readReps(text, { answering } = {}) {
  const t = String(text || "").toLowerCase();
  const m = t.match(/(\d{1,3})\s*(?:reps?\b|@|x\s*\d)/) || t.match(/(\d{1,3})\s*(?:times|rep)\b/);
  if (m) return Number(m[1]);
  if (/\bsame\b/.test(t) && !/\b(kg|kilos?|weight|load|side|hand|plates?)\b/.test(t)) return { same: true };
  if (answering) { const b = t.replace(new RegExp(`${N}\\s*(?:kgs?|kilos?)`, "g"), " ").match(/(?:^|\s)(\d{1,3})(?!\d|[.,]\d)(?:\s|$|,)/); if (b) return Number(b[1]); }
  return undefined;
}

/** Weight for a set: a number, { same }, { delta } (added to the last set) or { total } (everything on the bar). */
export function readLoad(text, { answering } = {}) {
  const t = String(text || "").toLowerCase();
  const delta = t.match(new RegExp(`(?:\\+|plus|added|add|another|extra|more)\\s*${N}`));
  if (delta) return { delta: num(delta[1]) };
  if (/\bsame\b/.test(t) && !/same reps?\b/.test(t)) return { same: true };
  const total = t.match(new RegExp(`(?:total|all up|altogether|on the bar)\\s*(?:of|is|was|=|:)?\\s*${N}`)) || t.match(new RegExp(`${N}\\s*(?:kgs?)?\\s*(?:in total|total|altogether|overall|on the bar|all up|combined)`));
  if (total) return { total: num(total[1]) };
  const side = t.match(new RegExp(`${N}\\s*(?:kgs?)?\\s*(?:on\\s*)?(?:each|every|per|a|one)\\s*(?:side|hand|dumbbell|dumbell|arm)`));
  if (side) return num(side[1]);
  const at = t.match(new RegExp(`@\\s*${N}`)) || t.match(new RegExp(`(?:with|at|using)\\s*${N}\\s*(?:kgs?)?`));
  if (at) return num(at[1]);
  const kg = t.match(new RegExp(`${N}\\s*(?:kgs?|kilos?)\\b`));
  if (kg) return num(kg[1]);
  if (/\b(bodyweight|body weight|no weight|none)\b/.test(t)) return 0;
  if (answering) { const b = t.match(/^\s*(\d+(?:[.,]\d+)?)\s*$/); if (b) return num(b[1]); }
  return undefined;
}

/**
 * Several sets in one go: "12 @ 40, 10 @ 45, 8 @ 45", "12 -> 10 -> 8", "3 x 10", "3 sets of 10",
 * "12, 10, 8 with first 10 kg each side then added 2.5". Returns rows [{ reps, load?, delta?, same?, total? }] or undefined.
 */
export function readSetRows(text, { answering } = {}) {
  const t = String(text || "").toLowerCase();
  const pairs = [...t.matchAll(new RegExp(`(\\d{1,3})\\s*(?:reps?\\s*)?(?:@|at|x|×|with)\\s*${N}\\s*(?:kgs?)?`, "g"))].filter((m) => /@|kg|at|with/.test(m[0]));
  if (pairs.length >= 2) return pairs.map((m) => ({ reps: Number(m[1]), load: num(m[2]) }));
  const nSets = t.match(/(\d+)\s*sets?\s*(?:of|x|×|with)\s*(\d{1,3})\b(?!\s*kg)/) || t.match(/\b(\d+)\s*[x×]\s*(\d{1,3})\b(?!\s*(?:kg|@))/);
  if (nSets && Number(nSets[1]) >= 1 && Number(nSets[1]) <= 20) {
    // "2 sets of 10 with 20 kg each side": one weight for every set (the bar's own weight is not it).
    const kgs = kgFigures(t.replace(new RegExp(`(?:rod|bar|barbell)\\D{0,12}${N}\\s*kgs?|${N}\\s*kgs?\\s*(?:rod|bar|barbell)\\b`, "g"), " "));
    const total = /\b(total|on the bar|altogether)\b/.test(t);
    return Array.from({ length: Number(nSets[1]) }, () => ({ reps: Number(nSets[2]), ...(kgs.length === 1 ? { [total ? "total" : "load"]: kgs[0] } : {}) }));
  }
  // Strip weights and "added 2.5" so their numbers are not read as reps.
  const first = t.match(new RegExp(`first\\s*${N}\\s*(?:kgs?)?`));
  const delta = t.match(new RegExp(`(?:\\+|plus|added|add|another|extra)\\s*(?:another\\s*)?${N}`));
  const kgs = kgFigures(t);
  let rest = t.replace(new RegExp(`first\\s*${N}\\s*(?:kgs?)?`, "g"), " ").replace(new RegExp(`${N}\\s*(?:kgs?|kilos?)\\b`, "g"), " ").replace(new RegExp(`(?:\\+|plus|added|add|another|extra)\\s*(?:another\\s*)?${N}`, "g"), " ");
  // "3 sets, 12 then 10 then 8": the 3 counts the sets. ("12 sets , then 10, 8" has "then" after the comma, so there 12 is a rep count.)
  let hadCount = false;
  rest = rest.replace(/\b(\d{1,2})\s*sets?\s*[,:;]\s*(?=\d)/, () => { hadCount = true; return " "; });
  const list = rest.match(/(\d{1,3})((?:\s*(?:sets?|reps?)?\s*(?:,|->|→|=>|-|–|—|\/|then|and)\s*(?:then\s+)?\d{1,3}\b)+)/);
  if (!list) return undefined;
  const reps = `${list[1]}${list[2]}`.split(/\D+/).filter(Boolean).map(Number).slice(0, 20);
  if (reps.length < 2 || (!answering && !hadCount && !/\b(reps?|sets?|then|->|→)\b/.test(rest))) return undefined;
  const sideFor = /\b(each|every|per|a)\s*(side|hand|dumbbell|arm)\b/.test(t);
  const base = first ? num(first[1]) : kgs.length === 1 && !/total|on the bar/.test(t) ? kgs[0] : undefined;
  const total = /\b(total|on the bar|altogether)\b/.test(t) && !sideFor;
  const rows = reps.map((r) => ({ reps: r }));
  if (base !== undefined) rows[0][total ? "total" : "load"] = base;
  if (delta) { if (rows[1]) rows[1].delta = num(delta[1]); for (let i = 2; i < rows.length; i++) rows[i].same = true; }
  else if (base !== undefined) for (let i = 1; i < rows.length; i++) rows[i].same = true;
  return rows;
}

/** Corrections at the read-back: "set 2 was 45 kg each side", "set 3 only 6 reps", "make it 4 sets of 8". */
export function readEdits(text) {
  const t = String(text || "").toLowerCase();
  const out = [];
  for (const part of t.split(/[;\n]|(?<=\D)\.\s|,\s*(?=set\s*\d)|\band\b\s*(?=set\s*\d)/)) {
    const s = part.match(/\bset\s*(\d{1,2})\b/);
    if (!s) continue;
    const e = { set: Number(s[1]) };
    const reps = part.match(/(\d{1,3})\s*reps?\b/);
    if (reps) e.reps = Number(reps[1]);
    const load = readLoad(part.replace(/\bset\s*\d{1,2}\b/, " "));
    if (load !== undefined && typeof load !== "object") e.load = load;
    else if (load?.total != null) e.total = load.total;
    if (e.reps == null && e.load == null && e.total == null) { const b = part.replace(/\bset\s*\d{1,2}\b/, " ").match(/(\d+(?:[.,]\d+)?)/); if (b) e.reps = Number(b[1]); }
    if (e.reps != null || e.load != null || e.total != null) out.push(e);
  }
  return out;
}

/** Minutes in plain words ("45 min", "an hour", "1.5 hours", "half an hour"). */
export function readMinutes(text, { answering } = {}) {
  const t = String(text || "").toLowerCase();
  if (/half an hour|half hour/.test(t)) return 30;
  if (/\b(an|one|1) hour\b(?!s)/.test(t) && !/\d+\s*(?:min|m\b)/.test(t)) return 60;
  const h = t.match(new RegExp(`${N}\\s*(?:h|hr|hrs|hours?)\\b`));
  const m = t.match(/(\d+)\s*(?:m|min|mins|minutes?)\b/);
  if (h) return Math.round(num(h[1]) * 60) + (m ? Number(m[1]) : 0);
  if (m) return Number(m[1]);
  if (answering) { const b = t.match(/^\s*(\d{1,3})\s*$/); if (b) return Number(b[1]); }
  return undefined;
}
