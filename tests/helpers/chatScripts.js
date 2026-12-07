import { expect } from "vitest";

// Trainer-style conversations, written once and run two ways: offline against the rules parser (always, in Vitest), and
// against the real model when a key is available (scripts/chat-flows-live.mjs). Each script gives the person's first
// message and how they answer whichever question comes next, so it does not depend on the exact order the flow asks in.
// `expect(entries)` checks what would be saved.
const sets = (entries, i = 0) => entries[i].sets.map((s) => [s.reps, s.kg]);

export const SCRIPTS = [
  {
    name: "bench press, the user's own words: reps list, 10 kg each side, then added 2.5",
    domain: "body",
    first: "bench press, 12 sets , then 10, 8 each where i had first 10 kg on each, and added another 2,5",
    answers: [[/barbell|dumbbell/i, "Barbell"], [/bar itself/i, "20"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { expect(e).toHaveLength(1); expect(e[0]).toMatchObject({ name: "Bench press", exerciseId: "bench" }); expect(e[0].minutes).toBeUndefined(); expect(sets(e)).toEqual([[12, 40], [10, 45], [8, 45]]); },
  },
  {
    name: "pyramid with a different weight every set, asked one set at a time",
    domain: "body",
    first: "I did bench press with a barbell, 4 sets",
    answers: [[/bar itself/i, "20"], [/Set 1 /i, "12 @ 10"], [/Set 2 /i, "10 @ 15"], [/Set 3 /i, "8 @ 20"], [/Set 4 /i, "6 @ 25"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => expect(sets(e)).toEqual([[12, 40], [10, 50], [8, 60], [6, 70]]),
  },
  {
    name: "dumbbells: kg is per hand, never doubled or read as a total",
    domain: "body",
    first: "incline dumbbell press, 3 sets",
    answers: [[/Set 1 /i, "10 reps, 12 kg per hand"], [/Set 2 /i, "10 reps, same as last set"], [/Set 3 /i, "8 reps, +2 kg"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { expect(e[0].exerciseId).toBe("bench-incline"); expect(sets(e)).toEqual([[10, 12], [10, 12], [8, 14]]); },
  },
  {
    name: "a bodyweight exercise never asks about weight or equipment",
    domain: "body",
    first: "pull-ups 3 sets of 8",
    answers: [[/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => { expect(e[0].exerciseId).toBe("pullup"); expect(sets(e)).toEqual([[8, 0], [8, 0], [8, 0]]); },
    never: [/barbell|dumbbell|how much|bar itself/i],
  },
  {
    name: "everything in one sentence: the flow skips ahead to the read-back",
    domain: "body",
    first: "bench press with a barbell, bar 20 kg, 3 sets: 12 @ 10, 10 @ 12.5, 8 @ 12.5 kg each side",
    answers: [[/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => expect(sets(e)).toEqual([[12, 40], [10, 45], [8, 45]]),
    questionsAsked: 2, // the read-back and "another exercise?"
  },
  {
    name: "plates and bar given as a total: the flow converts back to plates per side",
    domain: "body",
    first: "deadlift barbell 2 sets of 5",
    answers: [[/bar itself/i, "20"], [/Set 1 /i, "total 100 kg"], [/Set 2 /i, "same as last set"], [/right|anything off/i, "Looks right"], [/another exercise/i, "That's all"]],
    expect: (e) => expect(sets(e)).toEqual([[5, 100], [5, 100]]),
  },
  {
    name: "a correction at the read-back, then a second exercise",
    domain: "body",
    first: "squats, barbell, 2 sets of 10 with 20 kg each side",
    answers: [[/bar itself/i, "skip"], [/right|anything off/i, ["set 2 was 8 reps with 25 kg each side", "Looks right"]], [/another exercise/i, ["Add another exercise", "That's all"]], [/which exercise/i, "pull-ups 3 sets of 6"]],
    expect: (e) => { expect(e).toHaveLength(2); expect(sets(e, 0)).toEqual([[10, 60], [8, 70]]); expect(sets(e, 1)).toEqual([[6, 0], [6, 0], [6, 0]]); },
  },
  {
    name: "cardio asks for minutes, effort is optional, nothing about sets",
    domain: "body",
    first: "I went for a run",
    answers: [[/how long/i, "40 minutes"], [/how hard/i, "skip"], [/another exercise/i, "That's all"]],
    expect: (e) => expect(e[0]).toMatchObject({ name: "Running / jogging", minutes: 40, intensity: "moderate" }),
    never: [/sets|reps|barbell/i],
  },
  {
    name: "hydration in one line",
    domain: "hydration",
    first: "2 glasses of water",
    answers: [],
    expect: (e) => expect(e).toEqual([{ ml: 500 }]),
  },
  {
    name: "mind: kind skipped, minutes asked",
    domain: "mind",
    first: "I sat quietly this morning",
    answers: [[/what kind/i, "skip"], [/how long/i, "10 minutes"]],
    expect: (e) => expect(e[0]).toMatchObject({ minutes: 10, kind: "meditation" }),
  },
  {
    name: "nutrition: several items, only the unclear ones are asked about",
    domain: "nutrition",
    first: "hummus on sourdough, 1 slice, and 2 eggs, 1 had the entire yolk",
    answers: [[/hummus/i, "2 tbsp"], [/slice of bread/i, "Regular (~45 g)"], [/eggs/i, "1 whole, 1 yolk only"]],
    expect: (e) => { const names = e.map((x) => x.name).join(" | "); expect(names).toMatch(/hummus/i); expect(names).toMatch(/sourdough/i); expect(names).toMatch(/whole egg/i); expect(names).toMatch(/yolk/i); },
  },
];

/**
 * Plays a script against `send(text) -> turn`. The person answers each question with the first answer rule that matches its text
 * (a rule with a list of answers gives them one after another). Returns { turns, questions, entries }.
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
  return { turns, questions: turns.filter((t) => t.type === "clarify").length, entries: turn.proposal.entries };
}
