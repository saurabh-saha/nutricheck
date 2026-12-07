// Matching what people say to the app's own exercise list (src/utils/exercises.js), so a chat entry is the same
// exercise the gym planner logs. Pure: no browser, storage or network.
import { EXERCISES } from "../../utils/exercises.js";

export const EQUIPMENT = ["barbell", "dumbbell", "machine", "bodyweight"];
export const EQUIPMENT_LABEL = { barbell: "Barbell", dumbbell: "Dumbbells", machine: "Machine / cable", bodyweight: "Bodyweight" };

const byId = (id) => EXERCISES.find((e) => e.id === id);
// "Running / jogging (time)" is just "Running" in a sentence.
const brief = (e) => ({ id: e.id, name: e.kind === "reps" ? e.name : e.name.replace(/\s*\((?:time|distance)\)$/, "").split(" / ")[0], kind: e.kind === "reps" ? "reps" : "time", category: e.category });

// What people call things -> exercise ids. Checked in order; first hit wins.
const ALIASES = [
  [/\bincline\b.*\b(?:bench|press|dumbbell)/, "bench-incline"],
  [/\bbench\b|chest press|(?:lie|lay|lying|laying|lied|lain)\b[^.]{0,25}\bbench|chest\s+(?:pull|push|lift)|chest[^.]{0,40}\b(?:rod|barbell|bar)\b|\b(?:rod|barbell|bar)\b[^.]{0,40}chest/, "bench"],
  [/\bromanian\b|\brdl\b/, "rdl"],
  [/\bdead\s*lifts?\b/, "deadlift"],
  [/\bgoblet\b/, "goblet"],
  [/\bsquats?\b/, "squat"],
  [/\bpull-?\s?ups?\b/, "pullup"],
  [/\bchin-?\s?ups?\b/, "chinup"],
  [/\bpush-?\s?ups?\b|\bpress-?ups?\b/, "pushup"],
  [/\b(?:lat\s*pull\s*-?down|pull-?down)\b/, "lat-pull"],
  [/\b(?:overhead|shoulder|military)\s*press\b|\bohp\b/, "ohp"],
  [/\bhammer\b/, "hammer"],
  [/\b(?:bicep|biceps)\b|\bcurls?\b/, "curl"],
  [/\bleg\s*press\b/, "leg-press"],
  [/\bleg\s*ext/, "leg-ext"],
  [/\bleg\s*curl/, "leg-curl"],
  [/\b(?:bent[- ]?over|barbell)\s*rows?\b/, "bent-row"],
  [/\b(?:seated|cable)\s*rows?\b/, "cable-row"],
  [/\blunges?\b/, "lunge"],
  [/\bhip\s*thrusts?\b/, "hip-thrust"],
  [/\bcalf\b/, "calf"],
  [/\blateral\b|\bside raises?\b/, "lateral"],
  [/\bpec\s*deck\b/, "pec-deck"],
  [/\bflys?\b|\bflyes\b/, "fly"],
  [/\bdips?\b/, "tri-dip"],
  [/\bplank\b/, "plank"],
  [/\bcrunch(?:es)?\b/, "crunch"],
  [/\bburpees?\b/, "burpee"],
  [/\btreadmill\b/, "treadmill"],
  [/\b(?:ran|run|running|jog\w*)\b/, "run"],
  [/\bwalk\w*/, "walk"],
  [/\b(?:cycl\w*|biking|bike)\b/, "cycle"],
  [/\bswim\w*/, "swim"],
  [/\bhiit\b/, "hiit"],
  [/\bskipping\b|\bjump rope\b/, "skipping"],
  [/\byoga\b/, "yoga"],
  [/\browing\b/, "rowing"],
];

// A body part or a half-name: not one exercise, so the person is asked to pick.
const PICKS = {
  chest: ["bench", "bench-incline", "fly", "pushup", "chest-press"],
  back: ["deadlift", "pullup", "lat-pull", "cable-row", "bent-row"],
  legs: ["squat", "leg-press", "lunge", "rdl", "leg-ext"],
  shoulders: ["ohp", "lateral", "shoulder-press", "front-raise", "arnold"],
  arms: ["curl", "hammer", "pushdown", "tri-dip", "skull"],
  press: ["bench", "ohp", "shoulder-press", "leg-press", "chest-press"],
  row: ["bent-row", "cable-row", "db-row"],
  raise: ["lateral", "front-raise", "rear-delt"],
  glutes: ["hip-thrust", "glute-bridge", "sumo", "cable-kickback"],
  abs: ["crunch", "plank", "leg-raise", "russian"],
};
const PICK_RE = [[/\bchest\b/, "chest"], [/\bback\b/, "back"], [/\blegs?\b/, "legs"], [/\bshoulders?\b/, "shoulders"], [/\b(?:arms?|triceps?)\b/, "arms"], [/\bpress(?:es)?\b/, "press"], [/\brows?\b/, "row"], [/\braises?\b/, "raise"], [/\bglutes?\b/, "glutes"], [/\b(?:abs|core)\b/, "abs"]];

/**
 * Exercise from words. Returns { exercise } (one match), { pick: [exercise, ...] } (ambiguous: ask which) or null.
 * `among` is a list of ids just offered, so "the second one" or a name from the list is read against it.
 */
export function matchExercise(text, { among } = {}) {
  const t = String(text || "").toLowerCase();
  if (among?.length) {
    const hit = among.map(byId).filter(Boolean).find((e) => t.includes(e.name.toLowerCase().replace(/\s*\(.*\)/, "")) || new RegExp(`\\b${e.id.replace(/-/g, "[- ]?")}\\b`).test(t));
    if (hit) return { exercise: brief(hit) };
    const n = t.match(/^\s*(\d)\s*$/);
    if (n && among[Number(n[1]) - 1]) return { exercise: brief(byId(among[Number(n[1]) - 1])) };
  }
  for (const [re, id] of ALIASES) if (re.test(t) && byId(id)) return { exercise: brief(byId(id)) };
  const named = EXERCISES.find((e) => { const n = e.name.toLowerCase().replace(/\s*\(.*\)/, ""); return n.length > 4 && t.includes(n); });
  if (named) return { exercise: brief(named) };
  const part = PICK_RE.find(([re]) => re.test(t))?.[1];
  if (part) return { pick: PICKS[part].map(byId).filter(Boolean).map(brief) };
  return null;
}

export const exerciseChoices = (ids) => ids.map(byId).filter(Boolean).map(brief);
export const COMMON_LIFTS = ["bench", "squat", "deadlift", "ohp", "pullup", "curl"];

const BARBELL = new Set(["bench", "ohp", "deadlift", "rdl", "bent-row", "squat", "good-morning", "skull", "shrug", "upright", "clean-press", "thruster", "hip-thrust", "lunge"]);
const MACHINE = new Set(["lat-pull", "cable-row", "leg-press", "leg-ext", "leg-curl", "pec-deck", "chest-press", "cable-cross", "pushdown", "cable-lateral", "reverse-pec", "calf", "hip-thrust-machine", "hip-abduction", "cable-kickback", "face-pull", "leg-press-glute"]);
const DUMBBELL = new Set(["bench-incline", "fly", "db-row", "curl", "hammer", "conc-curl", "lateral", "front-raise", "arnold", "goblet", "rear-delt", "shoulder-press", "oh-tri"]);
const FLEX = new Set(["bench", "ohp", "squat", "lunge", "deadlift", "rdl", "bent-row", "shoulder-press"]); // also done with dumbbells

/** Which equipment makes sense for an exercise. A single answer means the flow does not need to ask. */
export function equipmentFor(exercise) {
  const id = exercise?.id;
  const e = id && byId(id);
  if (!e) return [...EQUIPMENT];
  if (id === "pullup" || id === "tri-dip" || (e.kind === "reps" && !BARBELL.has(id) && !MACHINE.has(id) && !DUMBBELL.has(id))) return ["bodyweight"]; // push-ups, crunches...
  const out = [];
  if (BARBELL.has(id)) out.push("barbell");
  if (DUMBBELL.has(id) || FLEX.has(id)) out.push("dumbbell");
  if (MACHINE.has(id) || id === "bench" || id === "squat") out.push("machine");
  return out.length ? out : [...EQUIPMENT];
}
