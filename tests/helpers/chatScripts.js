// Trainer-style conversations, written once and run three ways: offline against the rules parser (Vitest), against the real
// model (tests/chatFlows.live.test.js) and against both real models with a report (scripts/chat-eval.mjs, `npm run chat:eval`).
// Each script gives the person's first message and how they answer whichever question comes next, so it does not depend on the
// exact order the flow asks in. `expect(entries)` checks what would be saved and throws a readable Error when it is wrong.
// No test framework is imported here, so plain Node can run it.

const fail = (msg) => { throw new Error(msg); };
const same = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${what}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (cond, what) => { if (!cond) fail(what); };
const sets = (entries, i = 0) => entries[i]?.sets?.map((s) => [s.reps, s.kg]);
const names = (entries) => entries.map((e) => e.name).join(" | ");
const noDuration = (e) => ok(e.minutes === undefined && e.intensity === undefined, `a strength entry must not carry a duration or intensity (got minutes ${e.minutes}, intensity ${e.intensity})`);

export const SCRIPTS = [
  {
    name: "bench press, the user's own words: reps list, 10 kg each side, then added 2.5",
    domain: "body",
    first: "bench press, 12 sets , then 10, 8 each where i had first 10 kg on each, and added another 2,5",
    answers: [[/barbell|dumbbell/i, "Barbell"], [/bar itself/i, "20"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { same(e.length, 1, "one exercise"); same(e[0].exerciseId, "bench", "exercise"); noDuration(e[0]); same(sets(e), [[12, 40], [10, 45], [8, 45]], "sets (reps, total kg)"); },
  },
  {
    name: "pyramid with a different weight every set, asked one set at a time",
    domain: "body",
    first: "I did bench press with a barbell, 4 sets",
    answers: [[/bar itself/i, "20"], [/Set 1 /i, "12 @ 10"], [/Set 2 /i, "10 @ 15"], [/Set 3 /i, "8 @ 20"], [/Set 4 /i, "6 @ 25"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => same(sets(e), [[12, 40], [10, 50], [8, 60], [6, 70]], "sets (reps, total kg)"),
  },
  {
    name: "dumbbells: kg is per hand, never doubled or read as a total",
    domain: "body",
    first: "incline dumbbell press, 3 sets",
    answers: [[/Set 1 /i, "10 reps, 12 kg per hand"], [/Set 2 /i, "10 reps, same as last set"], [/Set 3 /i, "8 reps, +2 kg"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { same(e[0].exerciseId, "bench-incline", "exercise"); same(sets(e), [[10, 12], [10, 12], [8, 14]], "sets (reps, kg per hand)"); },
  },
  {
    name: "machine: weight is the stack, no bar question",
    domain: "body",
    first: "lat pulldown, 3 sets",
    answers: [[/Set 1 /i, "12 @ 40"], [/Set 2 /i, "10 @ 45"], [/Set 3 /i, "8 @ 45"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { same(e[0].exerciseId, "lat-pull", "exercise"); same(sets(e), [[12, 40], [10, 45], [8, 45]], "sets (reps, stack kg)"); },
    never: [/bar itself|each side|per hand/i],
  },
  {
    name: "a bodyweight exercise never asks about weight or equipment",
    domain: "body",
    first: "pull-ups 3 sets of 8",
    answers: [[/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { same(e[0].exerciseId, "pullup", "exercise"); same(sets(e), [[8, 0], [8, 0], [8, 0]], "sets"); },
    never: [/barbell|dumbbell|how much|bar itself/i],
  },
  {
    name: "everything in one sentence: the flow skips ahead to the read-back",
    domain: "body",
    first: "bench press with a barbell, bar 20 kg, 3 sets: 12 @ 10, 10 @ 12.5, 8 @ 12.5 kg each side",
    answers: [[/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => same(sets(e), [[12, 40], [10, 45], [8, 45]], "sets (reps, total kg)"),
    maxQuestions: 2, // the read-back and "another exercise?"
  },
  {
    name: "plates and bar given as a total: the flow converts back to plates per side",
    domain: "body",
    first: "deadlift barbell 2 sets of 5",
    answers: [[/bar itself/i, "20"], [/Set 1 /i, "total 100 kg"], [/Set 2 /i, "same as last set"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => same(sets(e), [[5, 100], [5, 100]], "sets (reps, total kg)"),
  },
  {
    name: "a correction at the read-back, then a second exercise",
    domain: "body",
    first: "squats, barbell, 2 sets of 10 with 20 kg each side",
    answers: [[/bar itself/i, "skip"], [/right|anything off/i, ["set 2 was 8 reps with 25 kg each side", "Looks right"]], [/another exercise/i, ["Add another exercise", "That's all"]], [/which exercise/i, "pull-ups 3 sets of 6"]],
    expect: (e) => { same(e.length, 2, "two exercises"); same(sets(e, 0), [[10, 60], [8, 70]], "squat sets"); same(sets(e, 1), [[6, 0], [6, 0], [6, 0]], "pull-up sets"); },
  },
  {
    name: "vague answers: a body part, 'not sure', 'a few', then the real answers",
    domain: "body",
    first: "chest day",
    answers: [
      [/which one|tap the one/i, ["not sure", "Bench press"]],
      [/barbell, dumbbells or a machine/i, "Barbell"],
      [/bar itself/i, "skip"],
      [/how many sets|just a number, like 3|try once more/i, ["a few", "3"]],
      [/how many reps, and how much/i, "10 @ 15"],
      [/plates on ONE side|how much on each side/i, "15"],
      [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"],
    ],
    expect: (e) => { same(e[0].exerciseId, "bench", "exercise"); noDuration(e[0]); same(sets(e), [[10, 50], [10, 50], [10, 50]], "sets (reps, total kg)"); },
  },
  {
    name: "skip: bar weight skipped, assumed 20 kg and said so",
    domain: "body",
    first: "deadlift barbell 1 set of 5 with 60 kg each side",
    answers: [[/bar itself/i, "skip"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => same(sets(e), [[5, 140]], "sets (a skipped bar is 20 kg)"),
    notes: /20 kg bar/i,
  },
  {
    name: "cardio asks for minutes, effort is optional, nothing about sets",
    domain: "body",
    first: "I went for a run",
    answers: [[/how long/i, "40 minutes"], [/how hard/i, "skip"], [/another exercise/i, "That's all"]],
    expect: (e) => { ok(/run/i.test(e[0].name), `name should be a run, got ${e[0].name}`); same(e[0].minutes, 40, "minutes"); same(e[0].intensity, "moderate", "intensity (assumed)"); },
    never: [/sets|reps|barbell/i],
  },
  {
    name: "hydration in one line",
    domain: "hydration",
    first: "2 glasses of water",
    answers: [],
    expect: (e) => same(e, [{ ml: 500 }], "entries"),
  },
  {
    name: "mind: kind skipped, minutes asked",
    domain: "mind",
    first: "I sat quietly this morning",
    answers: [[/what kind/i, "skip"], [/how long/i, "10 minutes"]],
    expect: (e) => { same(e[0].minutes, 10, "minutes"); same(e[0].kind, "meditation", "kind (assumed)"); },
  },
  {
    name: "pizza without a photo: size, toppings, crust and slices are asked one at a time",
    domain: "nutrition",
    first: "a piece of pizza",
    answers: [[/how big/i, "Medium"], [/toppings/i, "Veg"], [/crust/i, "Thin crust"], [/how many slices/i, "2 slices"]],
    expect: (e) => { same(e.length, 1, "one item"); ok(/veg pizza/i.test(e[0].name), `name: ${e[0].name}`); ok(e[0].grams > 60 && e[0].grams < 400, `grams look wrong: ${e[0].grams}`); ok(e[0].calories > 100 && e[0].calories < 900, `kcal look wrong: ${e[0].calories}`); },
  },
  {
    name: "a food not in the list: portion and preparation asked, estimate flagged as rough",
    domain: "nutrition",
    first: "a bowl of mystery stew",
    answers: [[/how much/i, "about 250 g"], [/how was the/i, "Boiled or steamed"]],
    expect: (e) => { same(e.length, 1, "one item"); same(e[0].grams, 250, "grams"); ok(e[0].calories > 50 && e[0].calories < 1200, `kcal look wrong: ${e[0].calories}`); },
    lowConfidence: true,
  },
  {
    name: "multi-food breakfast: every item accounted for, only unclear ones asked about",
    domain: "nutrition",
    first: "hummus on sourdough, 1 slice, and 2 eggs, 1 had the entire yolk",
    answers: [[/hummus/i, "2 tbsp"], [/slice of bread/i, "Regular (~45 g)"], [/eggs/i, "1 whole, 1 yolk only"]],
    expect: (e) => { const n = names(e); ok(/hummus/i.test(n), `missing hummus: ${n}`); ok(/sourdough/i.test(n), `missing bread: ${n}`); ok(/whole egg/i.test(n), `missing whole egg: ${n}`); ok(/yolk/i.test(n), `missing yolk: ${n}`); },
  },
];

/**
 * Plays a script against `send(text) -> turn`. The person answers each question with the first answer rule that matches its text
 * (a rule with a list of answers gives them one after another). Returns { turns, questions, entries, problems }.
 * `problems` are conversation-level faults: a question asked twice, a question that should not have been asked, a missing read-back.
 */
export async function play(script, send) {
  const used = new Map();
  const turns = [];
  let turn = await send(script.first);
  turns.push(turn);
  for (let i = 0; i < 40 && turn.type !== "proposal"; i++) {
    const q = turn.questions?.[0]?.text || turn.text;
    const rule = script.answers.find(([re]) => re.test(q));
    if (!rule) throw new Error(`no answer for: ${q}\n(turn ${i + 1}, type ${turn.type})`);
    const choices = [].concat(rule[1]);
    const n = used.get(rule[0]) || 0;
    used.set(rule[0], n + 1);
    turn = await send(choices[Math.min(n, choices.length - 1)]);
    turns.push(turn);
  }
  if (turn.type !== "proposal") throw new Error("no proposal after 40 turns");
  const asked = turns.filter((t) => t.type === "clarify" && !/check$/.test(t.questions[0].id));
  const keys = asked.map((t) => t.questions[0].id + t.questions[0].text);
  const problems = [];
  if (new Set(keys).size !== keys.length) problems.push("a question was asked twice");
  if (script.never) for (const re of script.never) for (const t of turns) if (re.test(`${t.text} ${t.questions?.[0]?.text || ""}`)) problems.push(`asked something it should not have: ${re}`);
  if (script.maxQuestions != null && turns.filter((t) => t.type === "clarify").length > script.maxQuestions) problems.push(`more than ${script.maxQuestions} questions (the flow should have skipped ahead)`);
  if (script.domain === "body" && turn.proposal.entries.some((x) => x.sets) && !turns.some((t) => t.table)) problems.push("the set table was never read back");
  if (script.lowConfidence && turn.proposal.confidence !== "low") problems.push("an unknown food must be flagged as a rough estimate (confidence low)");
  if (script.notes && !script.notes.test(turn.proposal.note || "")) problems.push(`the proposal note does not say what was assumed (${script.notes})`);
  return { turns, questions: turns.filter((t) => t.type === "clarify").length, entries: turn.proposal.entries, problems };
}
