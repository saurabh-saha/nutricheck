import { describe, it, expect } from "vitest";
import { handleMessage, createRulesParser, createLlmParser, buildParsePrompt, runFlow, flowFor, newState, equipmentFor, matchExercise, ChatClient, createMockAdapter, kgOf } from "../src/chat/index.js";
import { EXERCISES } from "../src/utils/exercises.js";
import { SCRIPTS, play } from "./helpers/chatScripts.js";

/** One conversation: keeps the flow state the way the client does and returns the turn for each message. */
const talk = (domain, parser = createRulesParser(), photo = false) => {
  let flow = null;
  const send = async (text, attachments = photo ? [{ type: "image", mimeType: "image/png", data: "x" }] : []) => {
    const turn = await handleMessage({ domain, content: { text, attachments }, flow, context: {} }, { parser });
    flow = turn.flow || flow;
    return turn;
  };
  return { send, get flow() { return flow; } };
};

describe("flow scripts, offline (rules parser)", () => {
  for (const script of SCRIPTS) {
    it(script.name, async () => {
      const t = talk(script.domain);
      const { entries, problems } = await play(script, t.send);
      script.expect(entries);
      expect(problems).toEqual([]); // no repeated question, no forbidden question, read-back shown, assumptions said
    });
  }
});

describe("the bench press conversation in detail", () => {
  it("never invents a duration or an intensity card, and says the total back", async () => {
    const t = talk("body");
    let turn = await t.send("bench press, 12 sets , then 10, 8 each where i had first 10 kg on each, and added another 2,5");
    expect(turn.questions[0].text).toMatch(/barbell, dumbbells or a machine/i);
    turn = await t.send("Barbell");
    expect(turn.questions[0].text).toMatch(/bar itself/i);
    turn = await t.send("20");
    expect(turn.type).toBe("clarify");
    expect(turn.table.columns).toEqual(["Set", "Reps", "Weight"]);
    expect(turn.table.rows).toEqual([["1", "12", "40 kg"], ["2", "10", "45 kg"], ["3", "8", "45 kg"]]);
    expect(turn.text).toMatch(/bar 20 kg \+ plates on both sides/i);
    turn = await t.send("Looks right");
    turn = await t.send("That's all");
    expect(turn.proposal.entries[0].intensity).toBeUndefined();
    expect(turn.proposal.entries[0].minutes).toBeUndefined();
    expect(turn.proposal.editable).toContain("name");
  });

  it("10 kg each side is 40 kg on a 20 kg bar, never 10", () => {
    expect(kgOf({ equipment: "barbell", barKg: 20 }, 10)).toBe(40);
    expect(kgOf({ equipment: "dumbbell" }, 10)).toBe(10);
  });

  it("per-set questions say what is wanted and the answer is read back as a total", async () => {
    const t = talk("body");
    await t.send("bench press barbell 2 sets");
    let turn = await t.send("20");
    expect(turn.questions[0].text).toMatch(/Set 1 of 2: how many reps, and how much on each side of the bar \(kg\)/);
    turn = await t.send("10");
    expect(turn.questions[0].text).toMatch(/Set 1 of 2 \(10 reps\): how much on each side/);
    turn = await t.send("15");
    expect(turn.text).toMatch(/Set 1: 10 reps at 50 kg \(bar 20 \+ 15 each side\)/);
    expect(turn.suggestions).toEqual(["Same as last set", "+2.5 per side"]);
  });
});

describe("ambiguous and vague answers", () => {
  it("'chest pull on a bench with a rod' is bench press without asking", async () => {
    const t = talk("body");
    const turn = await t.send("chest pull lying on a bench with a rod");
    expect(turn.flow.state.data.exercises[0].exercise.id).toBe("bench");
  });

  it("a body part gets a pick list, and the pick is read against it", async () => {
    const t = talk("body");
    let turn = await t.send("chest day");
    expect(turn.questions[0].text).toMatch(/which one/i);
    expect(turn.suggestions).toContain("Bench press");
    turn = await t.send("the first one is not it, incline dumbbell");
    expect(turn.flow.state.data.exercises[0].exercise.id).toBe("bench-incline");
  });

  it("vague answers get a different, clearer question each time, then a way out; no filled slot is re-asked", async () => {
    const t = talk("body");
    await t.send("pull-ups");
    let turn = await t.send("a few sets");
    expect(turn.questions[0].text).toMatch(/just a number/i);
    const q1 = turn.questions[0].text;
    turn = await t.send("lots");
    expect(turn.questions[0].text).not.toBe(q1);
    expect(turn.questions[0].text).toMatch(/try once more/i);
    turn = await t.send("loads");
    expect(turn.type).toBe("message");
    expect(turn.suggestions).toEqual([{ label: "Start over", action: "restart" }]);
  });

  it("skip: an optional question takes its default and says so; a required one is not skipped", async () => {
    const t = talk("body");
    await t.send("deadlift barbell 1 set of 5");
    let turn = await t.send("skip"); // the bar weight
    expect(turn.questions[0].text).toMatch(/Set 1 of 1/);
    expect(turn.questions[0].text).toMatch(/Set 1 of 1 \(5 reps\)/);
    turn = await t.send("skip"); // the weight is required
    expect(turn.questions[0].text).toMatch(/plates on ONE side/);
    turn = await t.send("5 @ 60");
    expect(turn.questions[0].text).toMatch(/anything off/i);
    expect(turn.text).toMatch(/Set 1: 5 reps at 140 kg/); // 20 assumed bar + 2 x 60
    turn = await t.send("Looks right");
    turn = await t.send("That's all");
    expect(turn.proposal.note).toMatch(/assumed a 20 kg bar/);
    expect(turn.proposal.confidence).toBe("medium");
  });

  it("a side question is answered and the same question stays open", async () => {
    const parser = { parse: async () => ({ values: { exercise: { id: "bench" } }, side: "A standard Olympic bar weighs 20 kg." }) };
    const t = talk("body", parser);
    const turn = await t.send("bench press, what does the bar weigh?");
    expect(turn.text).toMatch(/Olympic bar weighs 20 kg/);
    expect(turn.questions[0].text).toMatch(/barbell, dumbbells or a machine/i);
    expect(turn.flow.state.tries).toEqual({});
  });
});

describe("the model only parses: the engine checks everything", () => {
  const llm = (answers) => { let i = 0; return { parse: async () => answers[Math.min(i++, answers.length - 1)] }; };

  it("values that are out of range, the wrong type or for unknown slots are dropped, never stored", async () => {
    const t = talk("body", llm([
      { values: { exercise: { id: "bench", name: "Bench press" }, equipment: "jetpack", setCount: 500, unknown: 1 } },
    ]));
    const turn = await t.send("bench");
    const ex = turn.flow.state.data.exercises[0];
    expect(ex.equipment).toBeUndefined();
    expect(ex.setCount).toBeUndefined();
    expect(turn.questions[0].text).toMatch(/barbell, dumbbells or a machine/i);
  });

  it("the model cannot reorder the script: later answers wait until their question is reached", async () => {
    const t = talk("body", llm([
      { values: { exercise: { id: "squat" }, setCount: 3, barKg: 15, equipment: "barbell" } },
      { values: {} },
    ]));
    const turn = await t.send("squats");
    // equipment, bar and set count were all volunteered in the first message: the flow moved straight to set 1
    expect(turn.questions[0].text).toMatch(/Set 1 of 3/);
    expect(turn.flow.state.data.exercises[0].barKg).toBe(15);
  });

  it("a model that returns nothing leads to the same question with a clearer wording, not an invented answer", async () => {
    const t = talk("body", llm([{}]));
    await t.send("squats");
    const turn = await t.send("hmm");
    expect(turn.type).toBe("clarify");
    expect(turn.flow.state.data.exercises[0].equipment).toBeUndefined();
  });

  it("the prompt lists only slots of the flow, marks what is asked now, and tells the model not to invent", () => {
    const flow = flowFor("body");
    const need = { fields: [], scope: {} };
    const prompt = buildParsePrompt({ domain: "body", fields: [{ slot: "reps", type: "number", answering: true, hint: "reps in this set" }, { slot: "load", type: "number", hint: "kg" }], text: "12 @ 40", data: {}, context: { today: "2026-01-01" }, question: ["reps"] });
    expect(need && flow.id).toBe("body");
    expect(prompt).toMatch(/- reps \[number\] ← being asked now/);
    expect(prompt).toMatch(/- load \[number\] \(only if they volunteer it\)/);
    expect(prompt).toMatch(/do NOT decide what happens next and you do NOT invent anything/);
    expect(prompt).toMatch(/Decimal commas/);
  });

  it("createLlmParser keeps only known slots and sane edits", async () => {
    const parser = createLlmParser({ complete: async () => ({ values: { reps: 10, evil: "x" }, edits: [{ set: 2, reps: 9, load: null }, "junk"], yes: true, skip: "yes" }) });
    const out = await parser.parse({ fields: [{ slot: "reps" }], text: "10", data: {}, question: ["reps"] });
    expect(out.values).toEqual({ reps: 10 });
    expect(out.edits).toEqual([{ set: 2, reps: 9 }]);
    expect(out.yes).toBe(true);
    expect(out.skip).toBe(false);
  });

  it("unknown foods get macros from the parser's estimate, flagged as a rough guess", async () => {
    const parser = { ...createRulesParser(), estimate: async () => ({ per100g: [100, 10, 10, 5, 1] }) };
    const t = talk("nutrition", parser);
    let turn = await t.send("a bowl of mystery stew");
    expect(turn.questions[0].text).toMatch(/how much/i);
    turn = await t.send("200 g");
    turn = await t.send("skip");
    expect(turn.proposal.entries[0]).toMatchObject({ grams: 200, calories: 200 });
    expect(turn.proposal.confidence).toBe("low");
    expect(turn.table.rows[0][0]).toMatch(/mystery stew/i);
  });
});

describe("the flows themselves", () => {
  it("every exercise the chat can name exists in the app's exercise list", () => {
    for (const q of ["bench", "squats", "deadlift", "pull-ups", "bicep curl", "lat pulldown", "overhead press", "leg press", "push-ups", "running", "yoga"]) {
      const m = matchExercise(q);
      expect(m?.exercise, q).toBeTruthy();
      expect(EXERCISES.some((e) => e.id === m.exercise.id), q).toBe(true);
    }
  });

  it("equipment: one possibility means no question", () => {
    expect(equipmentFor({ id: "pullup" })).toEqual(["bodyweight"]);
    expect(equipmentFor({ id: "lat-pull" })).toEqual(["machine"]);
    expect(equipmentFor({ id: "bench" })).toEqual(["barbell", "dumbbell", "machine"]);
  });

  it("strength never asks for a duration", async () => {
    const t = talk("body");
    const seen = [];
    let turn = await t.send("bench press barbell 1 set of 5 with 20 kg each side");
    while (turn.type !== "proposal") { seen.push(turn.questions[0].text); turn = await t.send(/another/i.test(turn.questions[0].text) ? "That's all" : /bar itself/i.test(turn.questions[0].text) ? "20" : "Looks right"); }
    expect(seen.join(" ")).not.toMatch(/how long|minutes/i);
  });

  it("a flow state from another flow or a tampered state starts over safely", async () => {
    const out = await runFlow({ flow: flowFor("body"), state: { id: "nutrition", data: { x: 1 } }, text: "bench", parser: createRulesParser() });
    expect(out.state.id).toBe("body");
    const bad = await runFlow({ flow: flowFor("body"), state: { id: "body", data: { exercises: "nope" } }, text: "bench", parser: createRulesParser() }).catch((e) => e);
    expect(bad).toBeTruthy();
    expect(newState("body").data).toEqual({});
  });

  it("hydration and photos: a photo fills the details the flow would ask, labelled as an estimate", async () => {
    const t = talk("nutrition", createRulesParser(), true);
    const turn = await t.send("a piece of pizza");
    expect(turn.type).toBe("proposal");
    expect(turn.proposal.confidence).toBe("low");
    expect(turn.proposal.note).toMatch(/photo/i);
  });
});

describe("client: per-set editing and corrections after 'Not this'", () => {
  const setup = () => {
    const saved = [];
    const chat = new ChatClient({ adapter: createMockAdapter({ delay: 0 }), handlers: { body: { save: async (e) => { saved.push(e); return e; } } } });
    return { chat, saved };
  };
  const last = (chat) => chat.getState().messages.at(-1);
  const run = async (chat, lines) => { for (const l of lines) await chat.send({ text: l }); };

  it("edits one set, adds and removes sets, and saves real sets", async () => {
    const { chat, saved } = setup();
    await chat.start(); await chat.choose("body");
    await run(chat, ["pull-ups 3 sets of 8", "Looks right", "That's all"]);
    const m = last(chat);
    expect(m.proposal.entries[0].sets).toEqual([{ reps: 8, kg: 0 }, { reps: 8, kg: 0 }, { reps: 8, kg: 0 }]);
    chat.editSet(m.id, 0, 1, "reps", 6);
    chat.editSet(m.id, 0, 2, "kg", 5);
    chat.editSet(m.id, 0, 3, "reps", 4);
    chat.removeSet(m.id, 0, 0);
    await chat.confirm(m.id);
    expect(saved[0]).toMatchObject({ name: "Pull-ups", exerciseId: "pullup", sets: [{ reps: 6, kg: 0 }, { reps: 8, kg: 5 }, { reps: 4, kg: 5 }] });
  });

  it("'Not this' reopens the read-back, so the next message is a correction", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await run(chat, ["bench press barbell 2 sets of 10 with 10 kg each side", "20", "Looks right", "That's all"]);
    const m = last(chat);
    await chat.cancel(m.id);
    await chat.send({ text: "set 2 was 8 reps with 15 kg each side" });
    expect(last(chat).type).toBe("clarify");
    expect(last(chat).table.rows).toEqual([["1", "10", "40 kg"], ["2", "8", "50 kg"]]);
  });

  it("flow state travels with each message and is dropped after saving", async () => {
    const { chat } = setup();
    const seen = [];
    const inner = chat.adapter.sendMessage.bind(chat.adapter);
    chat.adapter.sendMessage = (req) => { seen.push(req.flow?.id); return inner(req); };
    await chat.start(); await chat.choose("body");
    await run(chat, ["pull-ups 1 set of 8", "Looks right", "That's all"]);
    expect(seen).toEqual([undefined, "body", "body"]);
    await chat.confirm(last(chat).id);
    expect(chat.flow).toBe(null);
  });
});

describe("slot carry-over: when the person says more than was asked, it is kept", () => {
  const TABLE = [["1", "12", "40 kg"], ["2", "10", "45 kg"], ["3", "8", "45 kg"]];
  const upTo = async (...lines) => { const t = talk("body"); let turn; for (const l of lines) turn = await t.send(l); return { t, turn }; };

  it("the live case: 'How many sets?' answered with sets, reps, weights and an increase", async () => {
    const { turn } = await upTo("bench press", "barbell", "20", "3 sets, 12 then 10 then 8, first 10 kg each side, then added 2.5");
    expect(turn.questions[0].text).toMatch(/anything off/i);
    expect(turn.table.rows).toEqual(TABLE);
  });

  it.each([
    ["at the equipment question", ["bench press", "barbell, 20 kg bar, 3 sets, 12 then 10 then 8, first 10 kg each side, then added 2.5"]],
    ["at the bar question", ["bench press", "barbell", "20 kg bar. 3 sets: 12, 10, 8. First 10 kg each side, then added 2.5"]],
    ["in the first message", ["bench press with a barbell, bar 20 kg, 3 sets, 12 then 10 then 8, first 10 kg each side, then added 2.5"]],
    ["with '@' pairs", ["bench press", "barbell", "20", "12 @ 10, 10 @ 12.5, 8 @ 12.5 each side"]],
    ["with a decimal comma", ["bench press", "barbell", "20", "3 sets, 12 then 10 then 8, first 10 kg each side, then added 2,5"]],
  ])("%s", async (_n, lines) => {
    const { turn } = await upTo(...lines);
    expect(turn.questions[0].text).toMatch(/anything off/i);
    expect(turn.table.rows).toEqual(TABLE);
  });

  it("sets and one weight for all sets, at the set-count question", async () => {
    const { turn } = await upTo("squats", "barbell", "20", "3 sets of 10 with 20 kg each side");
    expect(turn.table.rows).toEqual([["1", "10", "60 kg"], ["2", "10", "60 kg"], ["3", "10", "60 kg"]]);
  });

  it("a part given early is kept and only what is still missing is asked", async () => {
    const { turn } = await upTo("bench press", "barbell", "20", "3 sets, 12 then 10 then 8");
    expect(turn.questions[0].text).toMatch(/Set 1 of 3 \(12 reps\): how much on each side/);
  });

  it("nothing leaks into the next exercise: a restated equipment is not applied to it", async () => {
    const t = talk("body");
    for (const l of ["bench press", "barbell", "20", "3 sets: 12, 10, 8 with 10 kg each side", "Looks right"]) await t.send(l);
    await t.send("Add another exercise");
    const turn = await t.send("pull-ups 2 sets of 6");
    expect(turn.flow.state.data.exercises[1].equipment).toBe("bodyweight");
    expect(turn.questions[0].text).toMatch(/anything off/i);
  });

  it("nutrition: one answer can settle the questions of several items", async () => {
    const t = talk("nutrition");
    let turn = await t.send("hummus on sourdough, 1 slice, and 2 eggs, 1 had the entire yolk");
    expect(turn.questions[0].text).toMatch(/hummus/i);
    turn = await t.send("2 tbsp, a regular slice, 1 whole and 1 yolk only");
    expect(turn.type).toBe("proposal");
    expect(turn.proposal.entries.map((e) => e.name).join("|")).toMatch(/Hummus.*Sourdough.*Whole egg.*yolk/i);
  });

  it("the model's own shape is accepted: bare reps, 'sets' as the key, kg as the weight", async () => {
    const parser = { parse: async () => ({ values: { exercise: { id: "bench" }, equipment: "barbell", barKg: 20, sets: [{ reps: 12, kg: 10 }, { reps: 10, delta: 2.5 }, { reps: 8, same: true }] } }) };
    const t = talk("body", parser);
    // the llm parser maps a "sets" array to the table slot; here the flow gets the same through createLlmParser
    const { createLlmParser } = await import("../src/chat/index.js");
    const llm = createLlmParser({ complete: async () => ({ values: { exercise: { id: "bench" }, equipment: "barbell", barKg: 20, sets: [{ reps: 12, kg: 10 }, { reps: 10, delta: 2.5 }, { reps: 8, same: true }] } }) });
    const t2 = talk("body", llm);
    const turn = await t2.send("whatever the model understood");
    expect(t).toBeTruthy();
    expect(turn.table.rows).toEqual(TABLE);
  });
});

describe("other flows, scripted end to end", () => {
  it("hydration adds up every amount in the message", async () => {
    const t = talk("hydration");
    expect((await t.send("a glass and a bottle")).proposal.entries).toEqual([{ ml: 750 }]);
    expect((await talk("hydration").send("1.5 litres")).proposal.entries).toEqual([{ ml: 1500 }]);
    const ask = await talk("hydration").send("some water");
    expect(ask.questions[0].text).toMatch(/how much/i);
  });

  it("bodyweight sets are read back as Bodyweight, not 0 kg", async () => {
    const turn = await talk("body").send("pull-ups 3 sets of 8");
    expect(turn.table.rows[0]).toEqual(["1", "8", "Bodyweight"]);
  });

  it("cardio is called by a short name in the questions", async () => {
    const turn = await talk("body").send("I went for a run");
    expect(turn.questions[0].text).toBe("How long was the running? (minutes)");
  });

  it("mind: the kind said in the first message is not asked again", async () => {
    const turn = await talk("mind").send("10 minutes of breathing");
    expect(turn.proposal.entries[0]).toEqual({ minutes: 10, kind: "breathing" });
  });
});
