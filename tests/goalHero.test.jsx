// F-734: the Goals hero (ring, number, sentence, text equivalent) and the chip values.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { act } from "react";
import widgetSrc from "../src/widgets/GoalTrackerWidget.jsx?raw";
import viewSrc from "../src/components/GoalTrackerView.jsx?raw";
import GoalHero from "../src/components/GoalHero.jsx";
import GoalScoreSheet from "../src/components/GoalScoreSheet.jsx";
import { Head } from "../src/widgets/GoalTrackerWidget.jsx";
import { useLocation } from "react-router-dom";
const Where = () => <span data-testid="where">{useLocation().pathname}</span>;
import { heroLabel, heroLines, ACTION_TEXT, chipMini, summarize, goalScore, scoreText, scoreOutOf10, outOf10Text, scoreBreakdown, needCount, windowState, buildGoalTracker, trainingCard, weightCard, supplementCard } from "../src/utils/goalTracker.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const G = (id, label, state, extra = {}) => ({ id, label, state, ...extra });
const cto = summarize([G("water", "Water", "slipping"), G("mind", "Mind", "almost"), G("omega3", "Omega-3", "almost"), ...["cal", "w", "s", "sat", "sug"].map((i) => G(i, i, "onTrack")), G("t", "Training", "almost")].slice(0, 9));
const out = (s) => renderToStaticMarkup(<MemoryRouter><GoalHero summary={s} /></MemoryRouter>);

describe("F-734 hero", () => {
  it("the CTO's example: 5 on track + 2 almost + 2 slipping is a goal score of 6 of 9, shown as 6.7 out of 10; the centre shows it, the text equivalent lists the counts", () => {
    const s = summarize([G("water", "Water", "slipping"), G("t", "Training", "slipping"), G("a", "A", "almost"), G("b", "B", "almost"), ...["c", "d", "e", "f", "g"].map((i) => G(i, i, "onTrack"))]);
    expect(s.score).toBe(6);
    expect(heroLabel(s)).toBe("Goal score 6.7 out of 10. To do: drink water regularly, work on training");
    const html = out(s);
    expect(html).toMatch(/data-testid="hero-number"[^>]*>6\.7</); expect(html).toMatch(/data-testid="hero-of-ten"[^>]*>\/10</);
    expect(html).toContain("goal score");
    expect(html).not.toMatch(/>on track<\/span>\s*<\/div>/);
    expect(html).toContain('aria-label="Goal score 6.7 out of 10. To do: drink water regularly, work on training"');
    expect(html).toContain("Drink water regularly"); expect(html).not.toContain("need you today"); // advice, not area names (F-762)
    expect(html).toContain("This week");
    expect(cto.total).toBeGreaterThan(0);
  });
  it("one decimal only when needed", () => {
    expect(goalScore([G("a", "A", "almost"), G("b", "B", "onTrack"), G("c", "C", "almost"), G("d", "D", "almost")]).score).toBe(2.5);
    expect(scoreText(2.5)).toBe("2.5"); expect(scoreText(6)).toBe("6"); expect(scoreText(0)).toBe("0");
    expect(out(summarize([G("a", "A", "almost")]))).toMatch(/hero-number"[^>]*>5</); // 0.5 of 1 is 5 out of 10
  });
  it("goalScore: done counts 1, almost half, slipping and waiting 0 and Not started 0, all in the total (F-758); empty list is 0/0", () => {
    expect(goalScore([G("a", "A", "done"), G("b", "B", "onTrack"), G("c", "C", "almost"), G("d", "D", "slipping"), G("e", "E", "waiting"), G("f", "F", "notStarted")]))
      .toEqual({ score: 2.5, total: 6, onTrack: 2, almost: 1, slipping: 1, other: 1, notStarted: 1 });
    expect(goalScore([G("a", "A", "slipping"), G("b", "B", "notStarted")])).toMatchObject({ score: 0, total: 2 });
    expect(goalScore([])).toEqual({ score: 0, total: 0, onTrack: 0, almost: 0, slipping: 0, other: 0, notStarted: 0 });
    expect(goalScore(undefined).total).toBe(0);
  });
  it("advice lines by state (F-762): slipping gives the phrase, almost has the prefix, all green and nothing logged keep their messages", () => {
    expect(heroLines(summarize([G("water", "Water", "slipping")]))).toMatchObject({ lines: ["Drink water regularly"], more: 0, prefix: "" });
    expect(heroLines(summarize([G("training", "Training", "almost"), G("b", "B", "onTrack")]))).toMatchObject({ lines: ["Exercise"], prefix: "Almost there:" });
    expect(heroLines(summarize([G("a", "Training", "almost"), G("b", "Mind", "almost"), G("c", "Omega-3", "almost")]))).toMatchObject({ lines: ["Work on training", "Work on mind", "Work on omega-3"], more: 0, prefix: "Almost there:" });
    expect(heroLines(summarize([G("a", "A", "onTrack"), G("b", "B", "done")])).lines).toEqual(["All goals on track. Nice."]);
    expect(heroLines(summarize([G("a", "A", "notStarted")])).lines).toEqual(["Log today to start your goals"]);
  });
});

describe("F-734 chip values", () => {
  it("'1 of 7 days · avg 1.8 L' is 1/7, '0 of 4 done' is 0/4, 'On time 1 of 1 week' is 1/1, the weight shows its kg, nothing otherwise", () => {
    expect(chipMini({ result: "1 of 7 days · avg 1.8 L · today 1.5 L" })).toBe("1/7");
    expect(chipMini({ result: "0 of 4 done" })).toBe("0/4");
    expect(chipMini({ result: "On time 1 of 1 week" })).toBe("1/1");
    expect(chipMini({ area: "weight", result: "68.5 kg on 13 Dec, 3.5 kg to go", visual: { now: "68.5 kg" } })).toBe("68.5 kg");
    expect(chipMini({ result: "No weigh-in yet", area: "weight", visual: {} })).toBe("");
  });
});

describe("F-738 the hero on Home is one link", () => {
  const s = summarize([G("w", "Water", "slipping"), G("a", "A", "almost"), G("b", "B", "onTrack"), G("c", "C", "onTrack")]);
  const home = renderToStaticMarkup(<MemoryRouter><GoalHero summary={s} goals={[]} to="/goals" /></MemoryRouter>);
  it("the card is ONE link to /goals (a stretched link, F-744) with the counts in its label, a chevron, 44 px; the info button is not in the card at all (it sits beside the Home heading, F-748)", () => {
    expect(home).toMatch(/^<div /);
    expect((home.match(/<a [^>]*>[^]*?<\/a>/g) || [])[0]).toMatch(/^<a [^>]*><\/a>$/); // the link holds nothing: no nested interactive element
    expect(home).toContain('href="/goals"');
    expect(home).toContain('aria-label="Goal score 6.3 out of 10. To do: work on water. Open goals"');
    expect(home).toContain('data-testid="hero-chevron"');
    expect(home).toContain("min-h-11"); expect(home).toContain("focus-visible:ring-2"); expect(home).toContain("active:scale-[0.99]");
    expect((home.match(/<a /g) || []).length).toBe(1);
    expect(home).not.toMatch(/<button|tabindex|score-info|score-history-link/); // F-748: the card holds only the ring, the text, the legend and the chevron; its link is its only control
    expect(home).not.toContain('role="img"'); // the ring is hidden: the link's label carries it
    expect(home).toContain("motion-reduce:transition-none");
  });
  it("the Goals hero is a plain section with no link (and no legend, F-763)", () => {
    const goals = renderToStaticMarkup(<MemoryRouter><GoalHero summary={s} /></MemoryRouter>);
    expect(goals).toMatch(/^<section /); expect((goals.match(/<a /g) || []).length).toBe(1); expect(goals).toContain('href="/history?filter=goals"'); expect(goals).toContain("Goal score history"); expect(goals).not.toContain('href="/goals"'); expect(goals).toContain('role="img"'); expect(goals).not.toContain("hero-chevron");
  });
  it("Home renders only the heading and the hero: no carousel, arrows, dots, badge or caught-up card", () => {
    const w = widgetSrc;
    expect(w).toMatch(/<GoalHero summary=\{tracker\.summary\} goals=\{tracker\.goals\} to=\{ROUTES\.goals\}/);
    for (const t of ["<GoalTrackerView", "planDeck", "snooze", "CaughtUp", "deckBadge", "GoalHead"]) expect(w).not.toContain(t);
    const view = viewSrc;
    for (const t of ["export function GoalTrackerView", "CaughtUpCard", "export function GoalHead", "snap-x"]) expect(view).not.toContain(t);
  });
});

describe("F-742 the score out of 10", () => {
  it("score / total * 10, one decimal, half up; a trailing .0 is dropped; no goals says No score yet", () => {
    expect(scoreOutOf10(6, 9)).toBe(6.7); expect(scoreOutOf10(5.5, 9)).toBe(6.1); expect(scoreOutOf10(9, 9)).toBe(10); expect(scoreOutOf10(0, 9)).toBe(0);
    expect(scoreOutOf10(0, 0)).toBe(0); expect(scoreOutOf10(7, 10)).toBe(7); expect(scoreOutOf10(1, 3)).toBe(3.3); expect(scoreOutOf10(1, 8)).toBe(1.3); // 1.25 rounds up
    expect(outOf10Text(6, 9)).toBe("6.7"); expect(outOf10Text(7, 10)).toBe("7"); expect(outOf10Text(9, 9)).toBe("10"); expect(outOf10Text(0, 9)).toBe("0"); expect(outOf10Text(0, 0)).toBe("No score yet");
    expect(heroLabel(summarize([]))).toBe("No score yet");
  });
});

// F-744: the personal "why this score" breakdown.
describe("F-744 scoreBreakdown", () => {
  const W = (id, label, state, evidence = "") => ({ id, label, area: id, state, evidence });
  const NINE = [W("cal", "Calories", "onTrack"), W("water", "Water", "slipping", "Reached on 1 of 6 days"), W("sat", "Saturated fat", "onTrack"), W("train", "Training", "almost", "1 session behind, 1 day left"), W("mind", "Mind", "onTrack"),
    W("om", "Omega-3", "almost", "2 of 3 days"), W("wt", "Weight", "onTrack"), W("sup", "Supplements", "onTrack"), W("sug", "Sugar", "slipping", "Over the limit")];
  it("the CTO's 5 on track + 2 almost + 2 slipping: 6 of 9 = 6.7, with points per goal", () => {
    const b = scoreBreakdown(NINE);
    expect(b).toMatchObject({ total: 9, points: 6, out10: 6.7, counts: { onTrack: 5, almost: 2, slipping: 2, other: 0 } });
    expect(b.rows.reduce((n, r) => n + r.points, 0)).toBe(6);
    expect(b.rows.find((r) => r.id === "train")).toMatchObject({ points: 0.5, reason: "1 session behind, 1 day left" });
    expect(b.rows.find((r) => r.id === "cal")).toMatchObject({ points: 1, reason: "" });
  });
  it("slipping first, then almost, then waiting 0, on track and done, then Not started (0 points, F-758), on track and done; the original order inside a state", () => {
    const b = scoreBreakdown([W("a", "A", "done"), W("b", "B", "onTrack"), W("c", "C", "waiting"), W("d", "D", "notStarted"), W("e", "E", "almost"), W("f", "F", "slipping")]);
    expect(b.rows.map((r) => r.id)).toEqual(["f", "e", "c", "d", "b", "a"]);
    expect(b.rows[3]).toMatchObject({ id: "d", points: 0 }); expect(b.total).toBe(6); // Not started counts in the total with 0 points
  });
  it("tip: the first slipping goal up to almost adds 0.5 / total * 10 (0.6 of 9); with none slipping the first almost goal on track; a Not started goal is the biggest gain (+1 point, water first); none when all on track", () => {
    expect(scoreBreakdown(NINE).tip).toEqual({ id: "water", label: "Water", from: "slipping", to: "almost", gain: 0.6 });
    expect(scoreBreakdown(NINE.filter((g) => g.state !== "slipping")).tip).toMatchObject({ id: "train", from: "almost", to: "onTrack", gain: 0.7 });
    expect(scoreBreakdown([W("a", "A", "onTrack"), W("b", "B", "notStarted")]).tip).toEqual({ id: "b", label: "B", from: "notStarted", to: "onTrack", gain: 5 });
    expect(scoreBreakdown([W("a", "A", "notStarted"), W("water", "Water", "notStarted"), W("c", "C", "onTrack")]).tip.id).toBe("water");
    expect(scoreBreakdown([W("a", "A", "onTrack")]).tip).toBeNull();
  });
  it("no goals: no rows, no tip, nothing to divide", () => {
    expect(scoreBreakdown([])).toMatchObject({ rows: [], total: 0, points: 0, out10: 0, tip: null });
  });
});

describe("F-744 the info button and the sheet", () => {
  let host, root;
  const W = (id, label, state, evidence = "") => ({ id, label, area: id, state, evidence });
  const goals = [W("cal", "Calories", "onTrack"), W("water", "Water", "slipping", "Reached on 1 of 6 days"), W("train", "Training", "almost", "1 session behind, 1 day left"), W("mind", "Mind", "onTrack"), W("wt", "Weight", "onTrack"), W("sup", "Supplements", "onTrack"), W("sat", "Sat", "onTrack"), W("sug", "Sugar", "slipping"), W("om", "Omega-3", "almost")];
  beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const open = async (to = "") => { await act(async () => root.render(<MemoryRouter><GoalHero summary={summarize(goals)} goals={goals} to={to} /></MemoryRouter>)); await act(async () => host.querySelector('[data-testid="score-info"]').click()); };
  it("a 44 px info button sits next to the history icon on Goals; it opens a dialog with the title, the rule, the arithmetic, every goal with state and points, the Open link and the tip", async () => {
    await open();
    const btn = host.querySelector('[data-testid="score-info"]');
    expect(btn.getAttribute("aria-label")).toBe("How this score is worked out"); expect(btn.className).toMatch(/h-11 w-11/);
    expect(btn.parentElement.querySelector('[data-testid="score-history-link"]')).toBeTruthy();
    const d = document.querySelector('[role="dialog"]');
    expect(d.textContent).toContain("Your score: 6.7 out of 10");
    expect(d.textContent).toContain("Each goal on track counts 1, almost counts half, the rest (including goals not started yet) count 0. Score = points divided by goals, times 10.");
    expect(d.querySelector('[data-testid="score-arithmetic"]')).toBeNull(); // F-747: no arithmetic box
    expect(d.textContent).not.toMatch(/2 almost = 1|total 6 of 9/);
    const rows = [...d.querySelectorAll('[data-testid="score-rows"] > li')];
    expect(rows).toHaveLength(9); expect(rows[0].textContent).toContain("Water"); expect(rows[0].textContent).toContain("Slipping"); expect(rows[0].getAttribute("aria-label")).toContain("Reached on 1 of 6 days");
    expect(rows[2].textContent).toContain("Training"); expect(rows[2].textContent).toContain("0.5"); expect(rows.at(-1).textContent).toContain("On track");
    expect(d.querySelector('[data-testid="score-rows"] a')).toBeNull(); // no Open links
    expect(d.querySelector('[data-testid="score-tip"]').textContent).toBe("Bringing Water up to almost and your score goes up by 0.6.");
  });
  it("Esc closes it", async () => {
    await open();
    expect(document.querySelector('[role="dialog"]')).toBeTruthy();
    await act(async () => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it("Goals keeps the button in the card; the card has no Home link there", async () => {
    await open();
    expect(host.querySelector('[data-testid="goal-hero-link"]')).toBeNull();
    expect(host.querySelector('[data-testid="goal-hero"] [data-testid="score-info"]')).toBeTruthy();
  });
});

// F-747: every row of the breakdown has the same shape and the same evidence line, from the state computation.
describe("F-747 uniform rows with the evidence line", () => {
  const TODAY = new Date(2026, 11, 9, 12);
  const key = (n) => { const d = new Date(2026, 11, 9 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const waterDays = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [key(n), { ml: n === 1 ? 2500 : 900 }]));
  const get = (extra = {}) => buildGoalTracker({ today: TODAY, profile: { weight: 68, startWeight: 70, goalWeight: 65 }, intake: { calories: 1606 }, history: [], water: { goal: 2500, days: waterDays }, mind: null, ...extra }).goals;
  it("target goal in plain English: the same numbers that set the Slipping chip (F-763)", () => {
    const g = get().find((x) => x.id === "water");
    expect(g.state).toBe("slipping");
    expect(g.evidence).toBe("You did this on 1 of the last 7 days. To be on track, do it on at least 5.");
    expect(g.reason).toBe(g.evidence); // the reason line uses the same sentence
  });
  it("needed of judged for every size: 4 of 5, 3 of 4, 5 of 6, 7 of 10; the state is on track exactly when reached >= needed", () => {
    for (const [judged, needed] of [[1, 1], [2, 2], [3, 3], [4, 3], [5, 4], [6, 5], [7, 5], [10, 7]]) expect(needCount(judged, 0.7)).toBe(needed);
    for (let met = 0; met <= 6; met += 1) {
      const days = Array.from({ length: 6 }, (_, i) => ({ date: key(6 - i), today: false, status: i < met ? "met" : "missed", value: 1 }));
      const t = windowState(days, true, "goal", 1);
      expect((t.state === "onTrack"), `${met} of 6`).toBe(met >= t.needed);
    }
  });
  it("limit goal: 5 of 7 days under the limit is on track (70% of 7, rounded up)", () => {
    const hist = [1, 2, 3, 4, 5, 6].map((n) => ({ date: key(n), calories: n === 1 ? 1800 : 1400 }));
    const days = hist.map((h) => ({ date: h.date, today: false, status: h.calories <= 1606 ? "met" : "missed", value: h.calories }));
    const t = windowState([...days, { date: key(0), today: true, status: "pending", value: 0 }].reverse().reverse(), true, "limit", 1606);
    expect(t.needed).toBe(5); expect(t.judged).toBe(6); expect(t.under).toBe(5); expect(t.win).toBe(7); expect(t.state).toBe("onTrack");
  });
  it("training, supplements and weight use the same shape or a plain weekly line", () => {
    const tr = trainingCard({ perWeek: 4, last7: 2, ever: true, today: TODAY });
    expect(tr.evidence).toBe("You trained twice in the last 7 days. To be on track, train at least 3 times.");
    expect(weightCard({ weight: 68.5, goalWeight: 65, startWeight: 70, updatedDaysAgo: 2, lastDate: key(2), today: TODAY }).evidence).toBe("You weighed in this week.");
    expect(weightCard({ weight: 68.5, goalWeight: 65, startWeight: 70, updatedDaysAgo: 9, lastDate: key(9), today: TODAY }).evidence).toBe("Weigh in this week to stay on track.");
    const sp = { id: "d", name: "vitamin d3", schedule: { type: "daily", days: [] }, taken: { [key(1)]: true } };
    expect(supplementCard([sp], TODAY).evidence).toMatch(/^You (took your supplements as scheduled\.|missed a dose\. Take them as scheduled to be on track\.)$/);
  });
  it("every row of the sheet has the same layout (icon, name, chip, points, one evidence line), on track rows too, with no link and no reason block", () => {
    const goals = get();
    const b = scoreBreakdown(goals);
    expect(b.rows.length).toBe(goals.length);
    for (const r of b.rows) expect(r.reason, r.id).toBe(goals.find((g) => g.id === r.id).evidence);
    expect(b.rows.every((r) => r.reason)).toBe(true);
  });
});

describe("F-748 the Home heading row holds the info button", () => {
  let host, root;
  const goals = [{ id: "water", label: "Water", area: "water", state: "slipping", evidence: "Reached on 1 of 6 days · on track needs 5 of 6" }, { id: "cal", label: "Calories", area: "nutrition", state: "onTrack", evidence: "x" }];
  beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  it("source: the Home Head is a plain row, the heading is not a link, the info button follows the text, and the widget has the card link after it", () => {
    expect(widgetSrc).toMatch(/<h2 id="home-goals"[^>]*>Goal tracker<\/h2>\s*\{goals\?\.length > 0 && \(\s*<button type="button"[\s\S]*?aria-label="How this score is worked out"/);
    expect(widgetSrc).not.toMatch(/<Link[^>]*>Goal tracker/);
    expect(widgetSrc).toMatch(/<Head goals=\{tracker\.goals\} \/><GoalHero/);
    expect(widgetSrc).toMatch(/h-11 w-11/);
  });
  it("the button opens the dialog from Home without navigating; the card link is a separate later stop", async () => {
    const Page = () => (<><Head goals={goals} /><GoalHero summary={summarize(goals)} goals={goals} to="/goals" /><Where /></>);
    await act(async () => root.render(<MemoryRouter initialEntries={["/"]}><Page /></MemoryRouter>));
    const info = host.querySelector('[data-testid="score-info"]'), link = host.querySelector('[data-testid="goal-hero-link"]');
    expect(info.getAttribute("aria-label")).toBe("How this score is worked out");
    expect(info.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // Tab order: the info button, then the card link
    expect(host.querySelector("h2").compareDocumentPosition(info) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.contains(info)).toBe(false);
    await act(async () => info.click());
    expect(document.querySelector('[role="dialog"]').textContent).toContain("Your score:");
    expect(host.querySelector('[data-testid="where"]').textContent).toBe("/");
  });
});

describe("F-762 the hero gives advice, not area names", () => {
  const A = (id, state) => ({ id, label: id.toUpperCase(), area: "x", state });
  it("one phrase per goal id, in one table", () => {
    expect(ACTION_TEXT).toEqual({ water: "Drink water regularly", training: "Exercise", mind: "Take a few minutes for your mind", calories: "Stay under your calorie limit", sugar: "Cut back on sugar", saturatedFat: "Go easy on saturated fat", omega3: "Eat omega-3 rich foods", supplements: "Take your supplements", weight: "Update your weight this week" });
    for (const [id, text] of Object.entries(ACTION_TEXT)) expect(heroLines(summarize([A(id, "slipping")])).lines).toEqual([text]);
    expect(heroLines(summarize([{ id: "health", label: "LDL", area: "health", state: "slipping" }])).lines).toEqual(["Work on ldl"]);
  });
  it("a top 3: at most 3 lines, most severe first, no +N more (F-763)", () => {
    const h = heroLines(summarize([A("water", "slipping"), A("training", "slipping"), A("mind", "slipping"), A("sugar", "slipping")]));
    expect(h.lines).toEqual(["Drink water regularly", "Exercise", "Take a few minutes for your mind"]); expect(h.more).toBe(0);
    const html = out(summarize([A("water", "slipping"), A("training", "slipping"), A("mind", "slipping"), A("sugar", "slipping")]));
    expect(html).toContain("Drink water regularly"); expect(html).toContain("Exercise"); expect(html).not.toContain("Cut back on sugar"); expect(html).not.toContain("more</p>");
  });
  it("the almost variant only when nothing is slipping; slipping wins", () => {
    expect(heroLines(summarize([A("mind", "almost"), A("ok", "onTrack")]))).toMatchObject({ lines: ["Take a few minutes for your mind"], prefix: "Almost there:" });
    expect(heroLines(summarize([A("water", "slipping"), A("mind", "almost")]))).toMatchObject({ lines: ["Drink water regularly"], prefix: "" });
  });
  it("neither card has a legend, counts or a last-week line; the advice button is on Goals (Home has it beside the heading)", () => {
    const s = summarize([A("water", "slipping"), A("training", "slipping"), A("a", "onTrack")]);
    const home = renderToStaticMarkup(<MemoryRouter><GoalHero summary={s} to="/goals" /></MemoryRouter>);
    const goals = renderToStaticMarkup(<MemoryRouter><GoalHero summary={s} goals={[]} /></MemoryRouter>);
    for (const html of [home, goals]) { expect(html).not.toContain("hero-legend"); expect(html).not.toMatch(/1 on track|2 slipping|Last week|no data yet/); }
    expect(home).toContain('aria-label="Goal score 3.3 out of 10. To do: drink water regularly, exercise. Open goals"');
    expect(goals).toContain('data-testid="advice-button"'); expect(goals).toContain("This week&#x27;s advice"); expect(home).not.toContain("advice-button");
  });
});

describe("F-756 the ring centre fits in every state", () => {
  const six7 = summarize([G("water", "Water", "slipping"), G("t", "Training", "slipping"), G("a", "A", "almost"), G("b", "B", "almost"), ...["c", "d", "e", "f", "g"].map((i) => G(i, i, "onTrack"))]);
  const none = summarize([]); // no goals at all (goals not set): the only "No score yet" case left (F-758)
  it("no score: a small two-line text, no big-score class, no caption, nothing outside the clipped centre", () => {
    const html = out(none);
    expect(html).toMatch(/data-testid="hero-no-score"/); expect(html).toContain("No score<br/>yet");
    expect(html).toMatch(/class="text-\[13px\] font-semibold leading-tight[^"]*" data-testid="hero-no-score"/);
    expect(html).not.toContain("text-2xl"); expect(html).not.toContain("text-xl"); expect(html).not.toContain("hero-number"); expect(html).not.toContain("hero-caption"); expect(html).not.toContain("goal score"); expect(html).not.toContain("hero-of-ten");
    const centre = html.match(/data-testid="ring-centre">([\s\S]*?)<\/div><\/div>/)[1];
    expect(centre).toContain("No score");
    expect(html).toMatch(/h-\[66px\] w-\[66px\][^"]*overflow-hidden[^"]*text-center/);
  });
  it("0 shows a big 0 with /10 and the caption inside the centre", () => {
    const html = out(summarize([G("a", "A", "slipping"), G("b", "B", "slipping")]));
    const centre = html.match(/data-testid="ring-centre">([\s\S]*?)<\/div><\/div>/)[1];
    expect(centre).toMatch(/hero-number"[^>]*>0</); expect(centre).toContain("/10"); expect(centre).toContain("goal score"); expect(html).not.toContain("hero-no-score");
  });
  it("a new person (every goal Not started) sees 0 with /10 and the caption, not the no-score text (F-758)", () => {
    const html = out(summarize(Array.from({ length: 9 }, (_, i) => G("n" + i, "N" + i, "notStarted"))));
    expect(html).toMatch(/hero-number"[^>]*>0</); expect(html).toContain("goal score"); expect(html).not.toContain("hero-no-score"); expect(html).not.toMatch(/not started/);
  });
  it("6.7/10 and 10/10 keep the big number, the /10 and the caption, all inside the centre", () => {
    for (const [s, n] of [[six7, "6.7"], [summarize([G("a", "A", "onTrack"), G("b", "B", "onTrack")]), "10"]]) {
      const html = out(s);
      const centre = html.match(/data-testid="ring-centre">([\s\S]*?)<\/div><\/div>/)[1];
      expect(centre).toContain(`>${n}<`); expect(centre).toContain("hero-of-ten"); expect(centre).toContain("goal score");
      expect(html.indexOf("goal score")).toBeGreaterThan(html.indexOf("ring-centre")); expect(html.indexOf("goal score")).toBeLessThan(html.indexOf("hero-sentence"));
    }
  });
  it("snapshots of the centre per state: none, 0, 6.7, 10", () => {
    const c = (s) => out(s).match(/data-testid="ring-centre">([\s\S]*?)<\/div><\/div>/)[1].replace(/ class="[^"]*"/g, "");
    expect(c(none)).toMatchInlineSnapshot(`"<span data-testid="hero-no-score">No score<br/>yet</span>"`);
    expect(c(summarize([G("a", "A", "slipping")]))).toMatchInlineSnapshot(`"<span><span data-testid="hero-number">0</span><span data-testid="hero-of-ten">/10</span></span><span data-testid="hero-caption">goal score</span>"`);
    expect(c(six7)).toContain(">6.7<");
    expect(c(summarize([G("a", "A", "onTrack")]))).toContain(">10<");
  });
});

describe("F-756 long text clamps and the Body tile caption", () => {
  it("the ring centre is a fixed 66 px clipped box (inside the 96 px ring's inner circle), so long text can never spill", async () => {
    const src = (await import("../src/components/GoalHero.jsx?raw")).default;
    expect(src).toMatch(/h-\[66px\] w-\[66px\][^"]*overflow-hidden/); expect(src).toContain('className="relative h-24 w-24 shrink-0"');
    expect(src).not.toMatch(/text-2xl|text-3xl/);
  });
  it("Body tile: '0 kcal' is not shown before anything is burned", async () => {
    const src = (await import("../src/widgets/WorkoutWidget.jsx?raw")).default;
    expect(src).toContain("burned > 0 ? `${name} · ${kcal}` : name");
  });
});

describe("F-763 every row says n/7 (CTO: always x/7)", () => {
  const TODAY = new Date(2026, 11, 9, 12);
  const key = (n) => { const d = new Date(2026, 11, 9 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const rowsFor = (nDays, met) => {
    const days = Object.fromEntries(Array.from({ length: nDays }, (_, i) => [key(i + 1), { ml: i < met ? 2500 : 500 }]));
    const goals = buildGoalTracker({ today: TODAY, profile: { weight: 68, startWeight: 70, goalWeight: 65 }, intake: { calories: 1606 }, history: [], water: { goal: 2500, days }, mind: null }).goals;
    return scoreBreakdown(goals).rows;
  };
  it("water with 2, 4 and 7 days of data: the count is out of 7, the sentence never says 'so far' or another denominator", () => {
    for (const [n, met] of [[2, 1], [4, 2], [7, 5]]) {
      const w = rowsFor(n, met).find((r) => r.id === "water");
      expect(w.count).toBe(`${met}/7`);
      expect(w.full).toMatch(new RegExp(`on ${met} of the last 7 days\\. To be on track, do it on at least \\d\\.`)); expect(w.full).not.toMatch(/so far|your \d+ days/);
    }
  });
  it("short action phrases, a positive phrase on track, Not started with 0/7", () => {
    const rows = rowsFor(6, 6);
    expect(rows.find((r) => r.id === "water")).toMatchObject({ action: "Keep it up", count: "6/7" });
    const slip = rowsFor(6, 1).find((r) => r.id === "water");
    expect(slip).toMatchObject({ action: "Drink water regularly", count: "1/7" });
    expect(scoreBreakdown([{ id: "mind", label: "Mind", area: "mind", state: "notStarted", evidence: "E", rowCount: "0/7" }]).rows[0]).toMatchObject({ action: "Not started", count: "0/7" });
  });
  it("training shows n/target sessions; supplements on time / missed; weight weighed in / due", () => {
    expect(trainingCard({ perWeek: 4, last7: 1, ever: true, today: TODAY }).rowCount).toBe("1/4 sessions");
    expect(weightCard({ weight: 68.5, goalWeight: 65, startWeight: 70, updatedDaysAgo: 2, lastDate: key(2), today: TODAY }).rowCount).toBe("weighed in");
    expect(weightCard({ weight: 68.5, goalWeight: 65, startWeight: 70, updatedDaysAgo: 9, lastDate: key(9), today: TODAY }).rowCount).toBe("due");
    expect(scoreBreakdown([{ id: "training", label: "Training", area: "body", state: "slipping", evidence: "E", rowCount: "1/4 sessions" }]).rows[0]).toMatchObject({ action: "Exercise", count: "1/4 sessions" });
  });
  it("the sheet has the rule line once at the top, and each row's aria-label holds the full sentence", async () => {
    const host = document.createElement("div"); document.body.appendChild(host); const root = createRoot(host);
    await act(async () => root.render(<GoalScoreSheetForTest />));
    const t = document.body.innerHTML;
    expect((t.match(/We look at your last 7 days\. On track needs at least 5 days, almost needs 4\./g) || [])).toHaveLength(1);
    expect(t).toContain('aria-label="Water, Slipping, 0 points. You did this on 1 of the last 7 days.'); expect(t).toContain(">1/7<"); expect(t).not.toMatch(/so far/);
    await act(async () => root.unmount()); host.remove(); document.body.innerHTML = "";
  });
});
const GoalScoreSheetForTest = () => {
  const key = (n) => { const d = new Date(2026, 11, 9 - n, 12); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const days = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [key(i + 1), { ml: i < 1 ? 2500 : 500 }]));
  const goals = buildGoalTracker({ today: new Date(2026, 11, 9, 12), profile: {}, intake: { calories: 1606 }, history: [], water: { goal: 2500, days }, mind: null }).goals;
  return <GoalScoreSheet goals={goals} onClose={() => {}} />;
};

describe("F-763 chips on the Goals page are n/7 too", () => {
  it("a daily goal chip uses rowCount (n/7) and training n/target, never 4/6", () => {
    expect(chipMini({ rowCount: "4/7", result: "4 of 6 days" })).toBe("4/7");
    expect(chipMini({ rowCount: "1/4 sessions", result: "1 in the last 7 days" })).toBe("1/4");
  });
});
