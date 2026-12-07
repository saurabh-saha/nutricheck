import { describe, it, expect, vi } from "vitest";
import { ChatClient, createMockAdapter, createHttpAdapter, cleanEntry, sanitizeTurn, rescaleNutrition, checkUserContent, barbellKg, parseReps, ChatError } from "../src/chat/index.js";

const photo = { type: "image", mimeType: "image/jpeg", data: "AAAA", name: "p.jpg" };
const setup = () => {
  const save = { nutrition: vi.fn(async (e) => e), mind: vi.fn(async (e) => e), body: vi.fn(async (e) => e), hydration: vi.fn(async (e) => e) };
  const chat = new ChatClient({ adapter: createMockAdapter({ delay: 0 }), handlers: Object.fromEntries(Object.entries(save).map(([k, fn]) => [k, { save: fn }])) });
  return { chat, save };
};
const last = (chat) => chat.getState().messages.at(-1);

describe("start", () => {
  it("offers the four areas as chips", async () => {
    const { chat } = setup();
    await chat.start();
    expect(last(chat).suggestions.map((s) => s.domain)).toEqual(["nutrition", "mind", "body", "hydration"]);
  });
  it("tapping a chip sets the area and asks what happened", async () => {
    const { chat } = setup();
    await chat.start();
    await chat.choose("mind");
    expect(chat.getState().domain).toBe("mind");
    expect(last(chat).text).toMatch(/few words/i);
  });
});

describe("the pizza example", () => {
  it("asks one follow-up at a time, offers a photo first, then proposes", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "a piece of pizza" });
    let m = last(chat);
    expect(m.type).toBe("clarify");
    expect(m.questions[0].text).toMatch(/big/i);
    expect(m.requestImage).toBeTruthy();
    await chat.send({ text: "Medium" });
    expect(last(chat).questions[0].text).toMatch(/toppings/i);
    expect(last(chat).requestImage).toBeNull();
    await chat.send({ text: "Veg" });
    expect(last(chat).questions[0].text).toMatch(/crust/i);
    await chat.send({ text: "Thin crust" });
    expect(last(chat).questions[0].text).toMatch(/slices/i);
    await chat.send({ text: "2 slices" });
    m = last(chat);
    expect(m.type).toBe("proposal");
    expect(m.proposal.entry.name).toMatch(/pizza/i);
    expect(m.proposal.entry.grams).toBeGreaterThan(100);
    expect(m.proposal.entry.calories).toBeGreaterThan(200);
    expect(m.proposal.editable).toContain("grams"); // the card needs it to show editable fields
  });
  it("answers in one message skip the questions already answered", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "2 slices of large chicken pizza, thick crust" });
    expect(last(chat).type).toBe("proposal");
    expect(last(chat).proposal.entry.name).toMatch(/chicken/i);
  });
  it("a photo gets an estimate with low confidence", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "a piece of pizza" });
    await chat.send({ text: "here it is", attachments: [photo] });
    expect(last(chat).type).toBe("proposal");
    expect(last(chat).proposal.confidence).toBe("low");
    expect(last(chat).proposal.note).toMatch(/photo/i);
  });
  it("nothing is saved until confirm, then the handler gets the (edited) entry", async () => {
    const { chat, save } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "2 slices of medium veg pizza, regular crust" });
    const id = last(chat).id;
    expect(save.nutrition).not.toHaveBeenCalled();
    const before = last(chat).proposal.entry;
    await chat.confirm(id, { grams: before.grams * 2 });
    const saved = save.nutrition.mock.calls[0][0];
    expect(saved.grams).toBe(before.grams * 2);
    expect(saved.calories).toBeGreaterThan(before.calories * 1.9);
    expect(chat.getState().messages.find((m) => m.id === id).proposal.status).toBe("saved");
    expect(chat.getState().domain).toBeNull();
  });
  it("cancel saves nothing", async () => {
    const { chat, save } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "2 slices of medium veg pizza, regular crust" });
    await chat.cancel(last(chat).id);
    expect(save.nutrition).not.toHaveBeenCalled();
  });
});

describe("foods not in our list", () => {
  it("asks how much and offers a photo, then makes a rough estimate", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "I had paneer butter masala" });
    expect(last(chat).type).toBe("clarify");
    expect(last(chat).requestImage).toBeTruthy();
    await chat.send({ text: "Regular (~200 g)" });
    expect(last(chat).type).toBe("proposal");
    expect(last(chat).proposal.entry).toMatchObject({ name: "Paneer butter masala", grams: 200 });
    expect(last(chat).proposal.confidence).toBe("low");
  });
  it("known foods go straight to a proposal and respect counts and grams", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "2 bananas" });
    expect(last(chat).proposal.entry.grams).toBe(236);
    await chat.send({ text: "150 g rice" });
    expect(last(chat).proposal.entry.grams).toBe(150);
  });
});

describe("other areas", () => {
  it("hydration, mind, body ask for what's missing", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("hydration");
    await chat.send({ text: "some water" });
    expect(last(chat).type).toBe("clarify");
    await chat.send({ text: "2 glasses" });
    expect(last(chat).proposal.entry.ml).toBe(500);

    const b = setup().chat;
    await b.start(); await b.choose("mind");
    await b.send({ text: "meditated" });
    expect(last(b).questions[0].options).toContain("10 min");
    await b.send({ text: "10 min" });
    expect(last(b).proposal.entry.minutes).toBe(10);

    const c = setup().chat;
    await c.start(); await c.choose("body");
    await c.send({ text: "went for a run" });
    expect(last(c).questions[0].text).toMatch(/long/i);
    await c.send({ text: "30 min" });
    expect(last(c).proposal.entry).toMatchObject({ name: "Running", minutes: 30, intensity: "moderate" });
  });
  it("typing without picking an area still finds it, or asks", async () => {
    const { chat } = setup();
    await chat.start();
    await chat.send({ text: "drank 500 ml" });
    expect(last(chat).proposal.domain).toBe("hydration");
    const o = setup().chat;
    await o.start();
    await o.send({ text: "hmm" });
    expect(last(o).questions[0].options).toEqual(["Nutrition", "Mind", "Body", "Hydration"]);
  });
});

describe("errors", () => {
  it("shows a friendly message and retries", async () => {
    let fail = true;
    const adapter = { ...createMockAdapter({ delay: 0 }), sendMessage: async (r) => { if (fail) throw new ChatError("rate_limited", "x", { retryAfter: 120 }); return createMockAdapter({ delay: 0 }).sendMessage(r); } };
    const chat = new ChatClient({ adapter, handlers: {} });
    await chat.start(); await chat.choose("hydration");
    await chat.send({ text: "1 glass" });
    expect(last(chat).type).toBe("error");
    expect(last(chat).text).toMatch(/2 min/);
    fail = false;
    await chat.retry(last(chat).id);
    expect(last(chat).type).toBe("proposal");
  });
  it("a failed save keeps the proposal open", async () => {
    const chat = new ChatClient({ adapter: createMockAdapter({ delay: 0 }), handlers: { hydration: { save: async () => { throw new Error("offline"); } } } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await chat.start(); await chat.choose("hydration");
    await chat.send({ text: "1 glass" });
    const id = chat.getState().messages.at(-1).id;
    expect(await chat.confirm(id)).toBeNull();
    expect(chat.getState().messages.find((m) => m.id === id).proposal.status).toBeUndefined();
  });
  it("rejects empty or oversized messages before calling the adapter", () => {
    expect(checkUserContent({})).toMatch(/Say something/);
    expect(checkUserContent({ text: "x", attachments: [{ type: "image", mimeType: "image/gif", data: "a" }] })).toMatch(/JPEG/);
    expect(checkUserContent({ text: "hi" })).toBeNull();
  });
});

describe("schema", () => {
  it("cleans and bounds entries", () => {
    expect(cleanEntry("hydration", { ml: 99999 })).toEqual({ ml: 5000 });
    expect(cleanEntry("hydration", { ml: "abc" })).toBeNull();
    expect(cleanEntry("nutrition", { name: "x", grams: 100, calories: 10 })).toBeNull();
    expect(cleanEntry("body", { name: "Run", minutes: 20, intensity: "weird" }).intensity).toBe("moderate");
  });
  it("sanitizes model output and drops junk", () => {
    expect(sanitizeTurn({ type: "clarify", questions: [{ text: "Size?", options: ["S", "M"] }], requestImage: true })).toMatchObject({ type: "clarify", requestImage: { optional: true } });
    expect(sanitizeTurn({ type: "proposal", proposal: { domain: "mind", entry: { minutes: 0 } } })).toBeNull();
    expect(sanitizeTurn("nope")).toBeNull();
    expect(sanitizeTurn({ type: "clarify", questions: [] })).toBeNull();
  });
  it("rescales calories and macros with grams", () => {
    const e = rescaleNutrition({ name: "A", grams: 100, calories: 200, protein: 10, carbs: 20, fat: 5 }, 150);
    expect(e).toMatchObject({ grams: 150, calories: 300, protein: 15, carbs: 30, fat: 7.5 });
  });
});

describe("http adapter", () => {
  const res = (status, body, headers = {}) => ({ ok: status < 400, status, json: async () => body, headers: { get: (k) => headers[k] ?? null } });
  it("posts the contract shape with a bearer token and validates the turn", async () => {
    const fetchImpl = vi.fn(async () => res(200, { message: { type: "message", text: "hello" } }));
    const a = createHttpAdapter({ fetchImpl, getToken: async () => "tok" });
    const out = await a.sendMessage({ conversationId: "c1", domain: "mind", content: { text: "hi" }, history: [], context: {} });
    expect(out.message).toMatchObject({ type: "message", text: "hello" });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/v1/conversations/c1/messages");
    expect(init.headers.Authorization).toBe("Bearer tok");
  });
  it("maps errors to codes", async () => {
    const a = createHttpAdapter({ fetchImpl: async () => res(429, { error: { code: "rate_limited", message: "slow" } }, { "Retry-After": "90" }) });
    await expect(a.createConversation()).rejects.toMatchObject({ code: "rate_limited", retryAfter: 90 });
    const b = createHttpAdapter({ fetchImpl: async () => { throw new TypeError("offline"); } });
    await expect(b.createConversation()).rejects.toMatchObject({ code: "unavailable" });
  });
  it("rejects an unreadable turn", async () => {
    const a = createHttpAdapter({ fetchImpl: async () => res(200, { message: { type: "proposal" } }) });
    await expect(a.sendMessage({ conversationId: "c", content: { text: "x" } })).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("one message with several foods", () => {
  const SENTENCE = "humus bread which sardough cut and i had 1 piece with 2 eggs 1 had entire yolk";
  const ask = async (chat, text) => { await chat.send({ text }); return last(chat); };

  it("asks about each unknown (hummus, bread slice, whole vs yolk) instead of dropping or guessing", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    let m = await ask(chat, SENTENCE);
    const asked = [];
    // Answer whatever it asks with the first option until it proposes; remember what it asked.
    for (let i = 0; i < 6 && m.type === "clarify"; i++) { asked.push(m.questions[0].text); m = await ask(chat, m.questions[0].options[i === 2 ? 1 : 0]); }
    expect(asked.join(" | ")).toMatch(/hummus/i);
    expect(asked.join(" | ")).toMatch(/slice of bread/i);
    expect(asked.join(" | ")).toMatch(/whole|yolk/i);
    expect(m.type).toBe("proposal");
  });

  it("proposes bread, hummus and the eggs together, splitting whole egg from yolk", async () => {
    const { chat, save } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: SENTENCE });
    await chat.send({ text: "2 tbsp (~30 g)" });       // hummus
    await chat.send({ text: "Regular (~45 g)" });        // bread slice
    await chat.send({ text: "1 whole, 1 yolk only" });   // eggs
    const m = last(chat);
    expect(m.type).toBe("proposal");
    const names = m.proposal.entries.map((e) => e.name);
    expect(names).toEqual(["Hummus", "Sourdough bread", "Whole egg", "Egg yolk"]);
    expect(m.proposal.entries.map((e) => e.grams)).toEqual([30, 45, 50, 17]);
    expect(m.text).toMatch(/4 items/);              // says what it found, so a missing item is noticed
    expect(m.proposal.entry).toEqual(m.proposal.entries[0]);
    // Every item is saved on one confirm, nothing before.
    expect(save.nutrition).not.toHaveBeenCalled();
    await chat.confirm(m.id);
    expect(save.nutrition.mock.calls.map((c) => c[0].name)).toEqual(names);
  });

  it("each item is editable on its own and edits only change that item", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "2 eggs and a thick sourdough slice, hummus 30 g" });
    const m = last(chat);
    expect(m.type).toBe("proposal");
    const [first, second] = m.proposal.entries;
    chat.edit(m.id, "grams", second.grams * 2, 1);
    const after = chat.getState().messages.find((x) => x.id === m.id).proposal.entries;
    expect(after[0]).toEqual(first);
    expect(after[1].grams).toBe(second.grams * 2);
    expect(after[1].calories).toBeGreaterThan(second.calories * 1.9);
  });

  it("a failing save part-way keeps the unsaved items open and says how many were saved", async () => {
    let n = 0;
    const chat = new ChatClient({ adapter: createMockAdapter({ delay: 0 }), handlers: { nutrition: { save: async () => { if (++n === 2) throw new Error("x"); } } } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await chat.start(); await chat.choose("nutrition");
    await chat.send({ text: "a banana and an apple and 2 idli" });
    const id = last(chat).id;
    expect(last(chat).proposal.entries).toHaveLength(3);
    await chat.confirm(id);
    expect(last(chat).text).toMatch(/saved 1 of 3/i);
    expect(chat.getState().messages.find((x) => x.id === id).proposal.entries).toHaveLength(2);
    expect(chat.getState().messages.find((x) => x.id === id).proposal.status).toBeUndefined();
  });

  it("the contract refuses a proposal with an invalid item instead of passing a subset", () => {
    const ok = { name: "Egg", grams: 50, calories: 70 };
    expect(sanitizeTurn({ type: "proposal", proposal: { domain: "nutrition", entries: [ok, { name: "x" }] } })).toBeNull();
    const t = sanitizeTurn({ type: "proposal", proposal: { domain: "nutrition", entries: [ok, { ...ok, name: "Toast" }] } });
    expect(t.proposal.entries).toHaveLength(2);
    expect(t.proposal.entry.name).toBe("Egg");
  });
});

describe("Body: the strength conversation that used to loop", () => {
  const SET = "did not see time i did 1 chest pull where i had lie on a bench and a rod with 15kg on each side and the rod itself was 20kg";

  it("understands plate maths in plain words", () => {
    expect(barbellKg("a rod with 15kg on each side and the rod itself was 20kg")).toBe(50);
    expect(barbellKg("20kg bar and 10 kg each side")).toBe(40);
    expect(barbellKg("15kg on each side")).toBe(50); // no bar mentioned: the standard 20 kg bar
    expect(barbellKg("did 60 kg")).toBeNull();
  });

  it("'chest' then the long sentence: no duration question, maps to bench press at 50 kg, asks only for reps", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: "i had chest" });
    expect(last(chat).questions[0].text).toMatch(/which exercise/i);   // it needs the exercise, not a duration
    expect(last(chat).questions[0].optional).toBe(true);
    await chat.send({ text: SET });
    const m = last(chat);
    expect(m.type).toBe("clarify");
    expect(m.questions[0].id).toBe("reps");                              // not "How long was it?"
    expect(m.text).toMatch(/bench press/i);
    expect(m.text).toMatch(/50 kg/);
    await chat.send({ text: "8" });                                      // a bare number answers the reps question
    const p = last(chat);
    expect(p.type).toBe("proposal");
    expect(p.proposal.entry).toMatchObject({ name: "Bench press", exerciseId: "bench", sets: [{ reps: 8, kg: 50 }] });
    expect(p.proposal.entry.minutes).toBeUndefined();
  });

  it("everything in one go goes straight to a proposal, and confirm saves the set", async () => {
    const { chat, save } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: `${SET}, 8 reps` });
    expect(last(chat).type).toBe("proposal");
    expect(last(chat).proposal.entry.sets).toEqual([{ reps: 8, kg: 50 }]);
    chat.edit(last(chat).id, "sets", 3);
    chat.edit(last(chat).id, "kg", 55);
    await chat.confirm(last(chat).id);
    expect(save.body.mock.calls[0][0].sets).toEqual([{ reps: 8, kg: 55 }, { reps: 8, kg: 55 }, { reps: 8, kg: 55 }]);
  });

  it("a Skip on the reps question still lets the set be saved, labelled as assumed", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: SET });
    expect(last(chat).questions[0].optional).toBe(true);                 // the UI adds a Skip chip for optional questions
    await chat.skip();
    const p = last(chat);
    expect(p.type).toBe("proposal");
    expect(p.proposal.entry.sets).toEqual([{ reps: 10, kg: 50 }]);
    expect(p.proposal.note).toMatch(/assumed 10 reps/);
  });

  it("timed workouts have a skippable duration too", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: "went for a run" });
    expect(last(chat).questions[0].optional).toBe(true);
    await chat.skip();
    expect(last(chat).proposal.entry).toMatchObject({ name: "Running", minutes: 30 });
    expect(last(chat).proposal.note).toMatch(/skipped the time/);
  });

  it("loop guard: the same question twice in a row offers another way out instead of repeating", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("hydration");
    await chat.send({ text: "some water" });
    expect(last(chat).questions[0].text).toMatch(/how much/i);
    await chat.send({ text: "a bit" });                                  // unusable: asked again would be the same question
    const m = last(chat);
    expect(m.type).toBe("message");
    expect(m.suggestions.map((s) => s.action)).toEqual(["skip", "restart"]);
    const before = chat.getState().messages.length;
    await chat.start();                                                   // "Start over"
    expect(chat.getState().messages.length).toBeLessThan(before);
  });

  it("never asks the identical question for the same chat state after a usable reply", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: "i had chest" });
    const seen = [last(chat).questions[0].text];
    await chat.send({ text: SET });
    seen.push(last(chat).questions[0].text);
    expect(new Set(seen).size).toBe(2);
  });
});

describe("Body: reps in plain words, and the give-up prompt", () => {
  const SET = "i did 1 chest pull lying on a bench and a rod with 15kg on each side and the rod itself was 20kg";
  const reps = (s) => parseReps(s, { answer: true })?.map((x) => x.reps) ?? null;

  it("parses lists, pyramids, NxM and 'sets of'", () => {
    expect(reps("12 -> 8")).toEqual([12, 8]);
    expect(reps("12,10,8")).toEqual([12, 10, 8]);
    expect(reps("12-10-8")).toEqual([12, 10, 8]);
    expect(reps("12 then 8")).toEqual([12, 8]);
    expect(reps("12 → 10 → 8")).toEqual([12, 10, 8]);
    expect(reps("3x10")).toEqual([10, 10, 10]);
    expect(reps("3 sets of 10")).toEqual([10, 10, 10]);
    expect(reps("10 reps")).toEqual([10]);
    expect(reps("8")).toEqual([8]);
    expect(reps("lots")).toBeNull();
    expect(parseReps("12 @ 50kg, 8 @ 55kg")).toEqual([{ reps: 12, kg: 50 }, { reps: 8, kg: 55 }]);
    expect(parseReps("a rod 20kg with 15kg each side")).toBeNull(); // weights are not reps
  });

  it("'12 -> 8' answers the reps question: two sets at 50 kg, no give-up prompt", async () => {
    const { chat, save } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: "i had chest" });
    await chat.send({ text: SET });
    expect(last(chat).questions[0].id).toBe("reps");
    await chat.send({ text: "12 -> 8" });
    const p = last(chat);
    expect(p.type).toBe("proposal");
    expect(p.proposal.entry.sets).toEqual([{ reps: 12, kg: 50 }, { reps: 8, kg: 50 }]);
    expect(p.text).toMatch(/12, 8 reps/);
    await chat.confirm(p.id);
    expect(save.body.mock.calls[0][0].sets).toHaveLength(2);
  });

  it.each([["12,10,8", [12, 10, 8]], ["12-10-8", [12, 10, 8]], ["3x10", [10, 10, 10]], ["3 sets of 10", [10, 10, 10]], ["12 then 8", [12, 8]]])("'%s' as the reps answer", async (text, expected) => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: SET });
    await chat.send({ text });
    expect(last(chat).proposal.entry.sets.map((s) => s.reps)).toEqual(expected);
  });

  it("reps given together with the sentence, and per-set weights, skip the question", async () => {
    const a = setup().chat;
    await a.start(); await a.choose("body");
    await a.send({ text: `${SET}, 12 then 8 reps` });
    expect(last(a).proposal.entry.sets.map((s) => s.reps)).toEqual([12, 8]);
    const b = setup().chat;
    await b.start(); await b.choose("body");
    await b.send({ text: "bench press 12 @ 50kg, 8 @ 55kg" });
    expect(last(b).proposal.entry.sets).toEqual([{ reps: 12, kg: 50 }, { reps: 8, kg: 55 }]);
  });

  it("typing 'yes' at the give-up prompt skips the detail; it never repeats the question", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: SET });
    await chat.send({ text: "mmm lots" });                       // unusable -> same question -> give-up prompt
    expect(last(chat).guard).toBe(true);
    const asked = chat.getState().messages.filter((m) => m.type === "clarify").length;
    await chat.send({ text: "yes" });
    const p = last(chat);
    expect(p.type).toBe("proposal");                              // carried on with a labelled assumption
    expect(p.proposal.note).toMatch(/assumed 10 reps/);
    expect(chat.getState().messages.filter((m) => m.type === "clarify").length).toBe(asked);
  });

  it("free text at the give-up prompt is tried as an answer to the original question", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: SET });
    await chat.send({ text: "mmm lots" });
    expect(last(chat).guard).toBe(true);
    await chat.send({ text: "12 -> 8" });
    expect(last(chat).proposal.entry.sets.map((s) => s.reps)).toEqual([12, 8]);
  });

  it("still unusable after the prompt: the prompt again, never the question", async () => {
    const { chat } = setup();
    await chat.start(); await chat.choose("body");
    await chat.send({ text: SET });
    await chat.send({ text: "mmm lots" });
    await chat.send({ text: "huh what" });
    expect(last(chat).guard).toBe(true);
    expect(chat.getState().messages.filter((m) => m.type === "clarify")).toHaveLength(1);
  });
});
