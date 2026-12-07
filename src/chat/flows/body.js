// Body flow: a trainer's script. Which exercise -> equipment -> (bar) -> how many sets -> each set's reps and weight
// -> read the table back -> another exercise? Timed work (running, yoga...) asks for minutes and, optionally, effort.
// Duration is never asked for strength work and never invented.
import { tidy } from "../schema.js";
import { matchExercise, exerciseChoices, equipmentFor, EQUIPMENT, EQUIPMENT_LABEL, COMMON_LIFTS } from "./exercises.js";
import { readReps, readLoad, readSetRows, readMinutes, flagsOf, num } from "./read.js";

const cur = (root) => root.exercises?.[root.exercises.length - 1] || {};
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => (Number.isInteger(n) ? String(n) : String(r1(n)));
const equipOf = (ex) => ex.equipment || "barbell";
const barOf = (ex) => (typeof ex.barKg === "number" ? ex.barKg : 20);

/** Total kg for a set from what was said: bar + 2 x plates per side for a barbell, per hand for dumbbells, the stack for a machine. */
export const kgOf = (ex, load) => r1(equipOf(ex) === "barbell" ? barOf(ex) + 2 * (load || 0) : load || 0);
const loadText = (ex, s) => (equipOf(ex) === "barbell" ? `${fmt(kgOf(ex, s.load))} kg (bar ${fmt(barOf(ex))} + ${fmt(s.load)} each side)` : equipOf(ex) === "dumbbell" ? `${fmt(s.load)} kg per hand` : equipOf(ex) === "machine" ? `${fmt(s.load)} kg on the stack` : s.load ? `+${fmt(s.load)} kg` : "bodyweight");

/** The weight a set's answer means: a number as said, "same", "+2.5", or a total on the bar (turned into plates per side). */
function resolveLoad(raw, set, ex, prev) {
  if (typeof raw === "number" || (typeof raw === "string" && num(raw) !== null)) { const n = num(raw); return n >= 0 && n <= 500 ? n : undefined; }
  if (!raw || typeof raw !== "object") return undefined;
  if (raw.same) return prev?.load;
  if (raw.delta != null && prev?.load != null) return r1(prev.load + Number(raw.delta));
  if (raw.total != null) { const t = Number(raw.total); return equipOf(ex) === "barbell" ? (t - barOf(ex) >= 0 ? r1((t - barOf(ex)) / 2) : undefined) : t; }
  return undefined;
}

/** Fill the set table the person gave in one go; sets still missing a weight are asked one by one. */
function applyRows(rows, scope) {
  if (!Array.isArray(rows) || !rows.length || (scope.sets || []).some((s) => s.reps !== undefined)) return undefined;
  // Lenient about shape: a bare number is a rep count, and a model may call the weight kg / perSide / plates.
  const list = rows.slice(0, 20).map((r) => (typeof r === "number" || typeof r === "string" ? { reps: num(r) } : r && typeof r === "object" ? { ...r, load: r.load ?? r.perSide ?? r.plates ?? r.kg ?? undefined, delta: r.delta ?? r.added ?? r.increase ?? undefined } : null))
    .filter((r) => r && Number.isFinite(Number(r.reps)) && r.reps >= 1 && r.reps <= 200);
  if (!list.length) return undefined;
  scope.sets = [];
  list.forEach((r, i) => {
    const set = { _i: i, reps: Math.round(Number(r.reps)) };
    const load = resolveLoad(r.load ?? (r.total != null ? { total: r.total } : r.delta != null ? { delta: r.delta } : r.same ? { same: true } : undefined), set, scope, scope.sets[i - 1]);
    if (load !== undefined) set.load = load;
    scope.sets.push(set);
  });
  scope.setCount = scope.sets.length;
  return `${scope.sets.length} set${scope.sets.length > 1 ? "s" : ""}.`;
}

const exerciseField = {
  slot: "exercise", keep: false, type: "exercise",
  hint: "The exercise the person did, as { id, name, kind } using an id from the exercise list when one fits; { pick: [ids] } when it could be several; a plain name for something not in the list. kind is reps (sets and reps) or time.",
  ask: (s) => (s.exercisePick ? "Which one did you mean?" : "Which exercise was it?"),
  help: (s) => (s.exercisePick ? "Tap the one you did, or type its name." : "Tell me the exercise, like “bench press”, “squats” or “a 30 minute run”."),
  chips: (s) => (s.exercisePick ? exerciseChoices(s.exercisePick).map((e) => e.name) : exerciseChoices(COMMON_LIFTS).map((e) => e.name)),
  read: (text, { answering, data }) => {
    const m = matchExercise(text, { among: cur(data).exercisePick });
    if (m?.exercise) return m.exercise;
    if (m?.pick) return { pick: m.pick.map((e) => e.id) };
    const name = tidy(String(text).replace(/^(i\s+)?(did|do|was|had|were)\s+/i, ""), 40);
    const fl = flagsOf(name);
    return answering && !cur(data).exercisePick && !fl.yes && !fl.no && !fl.skip && !fl.change && /^[a-z][a-z \-']{2,38}$/i.test(name) && !/\b(skip|yes|no|ok|okay|sure)\b/i.test(name) ? { name } : undefined;
  },
  coerce(raw, scope) {
    if (raw?.pick) { const ids = raw.pick.map((p) => p?.id ?? p); const list = exerciseChoices(ids); if (list.length === 1) return list[0]; if (list.length > 1) scope.exercisePick = list.map((e) => e.id); return undefined; }
    const byId = raw?.id ? exerciseChoices([raw.id])[0] : null;
    if (byId) return byId;
    const name = tidy(raw?.name ?? (typeof raw === "string" ? raw : ""), 40);
    if (name.length < 2) return undefined;
    const m = matchExercise(name);
    if (m?.exercise) return m.exercise;
    delete scope.exercisePick;
    return { id: null, name, ...(raw?.kind === "reps" || raw?.kind === "time" ? { kind: raw.kind } : {}) };
  },
  ack: (v, s) => { delete s.exercisePick; return ""; },
};

const kindField = {
  slot: "kind", type: "enum", values: ["reps", "time"], optional: false,
  derive: (s) => s.exercise?.kind, hint: "reps for sets and reps with weights, time for timed work like running",
  ask: (s) => `Was the ${s.exercise?.name?.toLowerCase()} sets and reps, or timed?`, chips: ["Sets and reps", "Timed"],
  read: (text) => (/\b(sets?|reps?|weights?|lift)/i.test(text) ? "reps" : /\b(timed|time|minutes?|min|cardio|duration)\b/i.test(text) ? "time" : undefined),
};

const equipmentField = {
  slot: "equipment", type: "enum", values: EQUIPMENT, hint: "barbell, dumbbell, machine (also cables) or bodyweight",
  derive: (s) => { const o = equipmentFor(s.exercise); return o.length === 1 ? o[0] : undefined; },
  ask: (s) => `${s.exercise?.name}: was that with a barbell, dumbbells or a machine?`,
  chips: (s) => equipmentFor(s.exercise).map((e) => EQUIPMENT_LABEL[e]),
  read: (text) => (/\b(barbell|bar\b|rod|plates?|olympic)\b/i.test(text) ? "barbell" : /\b(dumb?bells?|dbs?|each hand|per hand)\b/i.test(text) ? "dumbbell" : /\b(machine|cables?|stack|smith)\b/i.test(text) ? "machine" : /\b(body ?weight|no weight)\b/i.test(text) ? "bodyweight" : undefined),
  ack: (v, s) => `${s.exercise?.name} with ${v === "machine" ? "a machine" : v === "bodyweight" ? "bodyweight" : v === "dumbbell" ? "dumbbells" : "a barbell"}.`,
};

const barField = {
  slot: "barKg", type: "number", min: 0, max: 60, optional: true, assume: 20, assumeNote: "I assumed a 20 kg bar.",
  hint: "weight of the bar itself in kg (usually 20, or 15, or 10 for a short or EZ bar)",
  ask: () => "How heavy is the bar itself? (kg)", help: () => "Just the bar with no plates: most gym bars are 20 kg. Say 20, or skip and I'll use 20.",
  chips: ["20", "15", "10"],
  read: (text, { answering }) => { const m = text.match(/(?:rod|bar|barbell)\s*(?:itself|alone|only)?\s*(?:is|was|weighs|weighing|=|of)?\s*(\d+(?:[.,]\d+)?)\s*kgs?\b/i) || text.match(/(\d+(?:[.,]\d+)?)\s*kgs?\s*(?:rod|bar|barbell)\b/i); if (m) return num(m[1]); if (answering) { const b = text.match(/^\s*(\d+(?:[.,]\d+)?)\s*(?:kgs?)?\s*(?:bar)?\s*$/i); if (b) return num(b[1]); } return undefined; },
  ack: (v) => `Bar ${fmt(v)} kg.`,
};

const tableField = {
  slot: "table", type: "table", silent: true, apply: applyRows,
  hint: "Only when they give several sets at once: rows [{ reps, load?, delta?, same?, total? }]. load = kg per side (barbell) / per hand (dumbbell) / on the stack (machine); delta = kg added to the previous set; same = same weight as the previous set; total = everything on the bar. Example: '3 sets, 12 then 10 then 8, first 10 kg each side, then added 2.5' gives [{reps:12,load:10},{reps:10,delta:2.5},{reps:8,same:true}] (an increase applies once, to the next set; later sets keep that weight). Also fill setCount.",
  read: (text) => readSetRows(text, { answering: false }),
};

const setCountField = {
  slot: "setCount", type: "number", integer: true, min: 1, max: 20, hint: "how many sets they did",
  ask: (s) => `How many sets of ${s.exercise?.name?.toLowerCase()}?`, help: () => "Just a number, like 3.", chips: ["2", "3", "4", "5"],
  read: (text, { answering }) => { const m = text.match(/(\d{1,2})\s*sets?\b/i) || (/^\s*\d{1,2}\s*$/.test(text) && answering ? [0, text.trim()] : null); return m ? Number(m[1]) : undefined; },
};

const repsField = {
  slot: "reps", keep: false, type: "number", integer: true, min: 1, max: 200, hint: "reps in this set",
  coerce: (raw, scope, root) => { if (raw?.same) { const prev = cur(root).sets?.[scope._i - 1]; return prev?.reps; } const n = num(raw); return Number.isFinite(n) && n >= 1 && n <= 200 ? Math.round(n) : undefined; },
  ask: (s, root) => `Set ${s._i + 1} of ${cur(root).setCount}: how many reps?`, help: (s) => `Set ${s._i + 1}: just the number of reps, like 10.`,
  chips: (s) => (s._i > 0 ? ["Same reps", "8", "10", "12"] : ["5", "8", "10", "12"]),
  read: (text, { answering }) => readReps(text, { answering }),
};

const stepChip = (ex) => (equipOf(ex) === "barbell" ? "+2.5 per side" : equipOf(ex) === "dumbbell" ? "+2 kg" : "+5 kg");

const loadField = {
  slot: "load", keep: false, type: "number", min: 0, max: 500, hint: "weight for this set: kg per side (barbell), per hand (dumbbell) or on the stack (machine). { same: true } for 'same as last set', { delta: n } for kg added to the last set, { total: n } when they give everything on the bar.",
  derive: (s, root) => (equipOf(cur(root)) === "bodyweight" ? 0 : undefined),
  coerce: (raw, scope, root) => resolveLoad(raw, scope, cur(root), cur(root).sets?.[scope._i - 1]),
  ask: (s, root) => { const ex = cur(root); return `Set ${s._i + 1} of ${ex.setCount}${s.reps ? ` (${s.reps} reps)` : ""}: how much ${equipOf(ex) === "barbell" ? "on each side of the bar (kg, not the total)" : equipOf(ex) === "dumbbell" ? "in each hand (kg)" : "on the stack (kg)"}?`; },
  help: (s, root) => { const ex = cur(root); return equipOf(ex) === "barbell" ? `Set ${s._i + 1}: plates on ONE side of the bar in kg, like “15”. I add the bar and the other side. Or say “total 60”.` : `Set ${s._i + 1}: the weight in kg, like “20”.`; },
  chips: (s, root) => (s._i > 0 ? ["Same as last set", stepChip(cur(root))] : []),
  read: (text, { answering }) => readLoad(text, { answering }),
  ack: (v, s, root) => { const ex = cur(root); return s.reps ? `Set ${s._i + 1}: ${s.reps} reps at ${loadText(ex, { load: v })}.` : ""; },
};

const minutesField = {
  slot: "minutes", type: "number", integer: true, min: 1, max: 600, hint: "minutes the session lasted",
  ask: (s) => `How long was the ${s.exercise?.name?.toLowerCase()}? (minutes)`, help: () => "Just the time, like “30 minutes”.", chips: ["15", "30", "45", "60"],
  read: (text, { answering }) => readMinutes(text, { answering }),
};
const intensityField = {
  slot: "intensity", type: "enum", values: ["light", "moderate", "hard"], optional: true, assume: "moderate", assumeNote: "I assumed moderate effort.",
  hint: "light, moderate or hard effort", ask: () => "How hard was it?", chips: ["Light", "Moderate", "Hard"],
  read: (text) => (/\b(light|easy|gentle|slow)\b/i.test(text) ? "light" : /\b(hard|intense|heavy|fast|tough)\b/i.test(text) ? "hard" : /\b(moderate|medium|normal|ok)\b/i.test(text) ? "moderate" : undefined),
};

const rows = (ex) => (ex.sets || []).map((s, i) => [String(i + 1), String(s.reps), equipOf(ex) === "bodyweight" && !s.load ? "Bodyweight" : `${fmt(kgOf(ex, s.load))} kg`]);
const show = (ex) => {
  const eq = equipOf(ex);
  const how = eq === "barbell" ? `Barbell, bar ${fmt(barOf(ex))} kg + plates on both sides.` : eq === "dumbbell" ? "Dumbbells, weight per hand." : eq === "machine" ? "Machine, weight on the stack." : "Bodyweight.";
  return { text: `${ex.exercise.name}. ${how}`, table: { title: ex.exercise.name, columns: ["Set", "Reps", "Weight"], rows: rows(ex) } };
};

/** Corrections at the read-back. `edits`: [{ set, reps?, load?, total? }]. Returns what was changed, in words. */
function applyEdits(scope, edits) {
  const done = [];
  for (const e of edits) {
    const i = Number(e.set) - 1;
    if (!Number.isInteger(i) || i < 0 || i > 19) continue;
    if (i === (scope.sets || []).length) { scope.sets.push({ _i: i, reps: scope.sets[i - 1]?.reps ?? 10, load: scope.sets[i - 1]?.load ?? 0 }); scope.setCount = scope.sets.length; }
    const s = scope.sets?.[i];
    if (!s) continue;
    if (e.reps != null && e.reps >= 1 && e.reps <= 200) s.reps = Math.round(e.reps);
    const load = e.total != null ? resolveLoad({ total: e.total }, s, scope, null) : e.load != null ? resolveLoad(e.load, s, scope, scope.sets[i - 1]) : undefined;
    if (load !== undefined) s.load = load;
    done.push(i + 1);
  }
  return done.length ? `Updated set${done.length > 1 ? "s" : ""} ${done.join(", ")}.` : "";
}

const strength = (s) => s.kind === "reps";
const body = {
  id: "body", domain: "body",
  steps: [{
    loop: { key: "exercises", more: { slot: "more", type: "yesno", ask: "Another exercise?", help: "Tap “Add another exercise”, or “That's all” to see what I'll log.", chips: ["Add another exercise", "That's all"], yesIf: ["exercise"], hint: "yes if they want to add another exercise; no if they are finished" } },
    steps: [
      { id: "exercise", fields: [exerciseField] },
      { id: "kind", when: (s) => Boolean(s.exercise), fields: [kindField] },
      { id: "equipment", when: strength, fields: [equipmentField] },
      { id: "bar", when: (s) => strength(s) && s.equipment === "barbell", fields: [barField] },
      { id: "table", when: strength, fields: [tableField] },
      { id: "setCount", when: strength, fields: [setCountField] },
      { loop: { key: "sets", count: (s) => s.setCount }, steps: [{
        id: "set", fields: [repsField, loadField],
        askAll: (s, root) => { const ex = cur(root); return `Set ${s._i + 1} of ${ex.setCount}: how many reps, and how much ${equipOf(ex) === "barbell" ? "on each side of the bar (kg)" : equipOf(ex) === "dumbbell" ? "in each hand (kg)" : "on the stack (kg)"}?`; },
        chips: (s, root) => (s._i > 0 ? ["Same as last set", stepChip(cur(root))] : []),
      }], when: strength },
      { id: "check", when: strength, confirm: { ask: "Is that right, or is anything off?", help: "Say “looks right”, or what to change, like “set 2 was 12 reps at 45 kg”.", chips: ["Looks right", "Change something"], show: (s) => show(s) } },
      { id: "minutes", when: (s) => s.kind === "time", fields: [minutesField] },
      { id: "intensity", when: (s) => s.kind === "time", fields: [intensityField] },
    ],
  }],

  applyEdits(scope, edits, root) { return applyEdits(cur(root), edits); },
  reopen(root) { const ex = cur(root); delete ex.check; delete ex.more; },

  async finish(root, { notes = [] }) {
    const done = (root.exercises || []).filter((e) => e.exercise);
    const entries = done.map((ex) => (ex.kind === "reps"
      ? { name: ex.exercise.name, ...(ex.exercise.id ? { exerciseId: ex.exercise.id } : {}), sets: ex.sets.map((s) => ({ reps: s.reps, kg: kgOf(ex, s.load) })) }
      : { name: ex.exercise.name, minutes: ex.minutes, intensity: ex.intensity || "moderate" }));
    const summary = done.map((ex) => (ex.kind === "reps" ? `${ex.exercise.name}: ${ex.sets.map((s) => `${s.reps}×${fmt(kgOf(ex, s.load))}`).join(", ")} kg` : `${ex.exercise.name}: ${ex.minutes} min`)).join(" · ");
    return { entries, text: `Here's what I'll log. ${summary}`, confidence: notes.length ? "medium" : "high", note: notes.join(" ") || undefined };
  },
};

export default body;
export { show as showExercise };
