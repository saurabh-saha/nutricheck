import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { GoalTrackerView } from "../src/components/GoalTrackerView.jsx";

const goal = (id) => ({ id, label: id, state: "onTrack", sentence: `${id} goal`, nudge: "Keep it up", route: "/x", visual: { type: "dots", days: [] } });
const summary = { good: 1, total: 1, headline: "1 of 1 goal on track this week", sub: "", worst: null };
const html = (goals) => renderToStaticMarkup(<MemoryRouter><GoalTrackerView goals={goals} summary={summary} newIds={new Set()} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} /></MemoryRouter>);

describe("goal carousel layout", () => {
  it("All caught up alone fills the row, so it sits centred between equal insets", () => {
    const out = html([]);
    expect(out).toContain("basis-full");
    expect(out).not.toContain("calc(100%-28px)");
  });
  it("with goals, every slide is the row minus a peek, so the next card shows and there is no dead space", () => {
    const out = html([goal("a"), goal("b"), goal("c")]);
    expect(out.match(/basis-\[calc\(100%-28px\)\]/g)).toHaveLength(4); // 3 goals + the caught-up slide
    expect(out).not.toContain("basis-full");
  });
  it("equal padding both sides of the row, snapping to the start with matching scroll padding, no page scroll", () => {
    const out = html([goal("a")]);
    expect(out).toContain("px-3");
    expect(out).toContain("scroll-px-3");
    expect(out).toContain("snap-start");
    expect(out).toContain("overflow-x-auto");
  });
});

describe("F-715 one goal card is short", () => {
  const g = { id: "calories", area: "nutrition", label: "Calories", state: "onTrack", sentence: "Calories: under 1,606 kcal a day, you kept under it 5 of 7 logged days", title: "Under 1,606 kcal a day", result: "5 of 7 days", nudge: "", route: "/x", visual: { type: "dots", days: [] } };
  it("shows the title and the result, no nudge line, and keeps the full sentence for screen readers", () => {
    const out = html([g]);
    expect(out).toContain("Under 1,606 kcal a day");
    expect(out).toContain("5 of 7 days");
    expect(out).toContain('aria-label="Calories: under 1,606 kcal a day, you kept under it 5 of 7 logged days"');
    expect(out).not.toMatch(/Keep it up|tracked|Missed/);
    expect(out).not.toContain("line-clamp-2"); // no empty nudge paragraph
  });
  it("shows a nudge only when there is one", () => {
    expect(html([{ ...g, state: "waiting", nudge: "Log 1 more day to see how you are doing" }])).toContain("Log 1 more day to see how you are doing");
  });
});

describe("F-716 the deck with few cards", () => {
  it("no cards: only the All caught up card, no arrows and no dots", () => {
    const out = html([]);
    expect(out).toContain("All caught up");
    expect(out).not.toContain("Previous goal");
    expect(out).not.toContain("Next goal");
    expect(out).not.toContain('role="tablist"');
  });
  it("one card: the card, the caught-up slide, arrows and two dots", () => {
    const out = html([goal("a")]);
    expect(out).toContain("Next goal");
    expect(out.match(/role="tab"/g)).toHaveLength(2);
  });
  it("F-733: the summary line is gone from the Home card, whatever the deck holds", () => {
    for (const deck of [[], [goal("a")]]) expect(html(deck)).not.toMatch(/on track ·|\d of \d on track|almost|slipping<\/span>/);
  });
});

describe("F-733 the See all goals button sits on the section label row", () => {
  const links = (out) => out.match(/<a[^>]*href="\/goals"[^>]*>/g) || [];
  it("the label row has 'Goal tracker' and exactly one See all goals link to the goals route, labelled for screen readers, with a 44 px tap area", () => {
    const out = html([goal("a")]);
    expect(out).toMatch(/<h2[^>]*id="home-goals"[^>]*>Goal tracker<\/h2>/);
    expect(links(out)).toHaveLength(1);
    expect(links(out)[0]).toMatch(/aria-label="See all goals"/); expect(links(out)[0]).toMatch(/title="See all goals"/);
    expect(links(out)[0]).toMatch(/h-11 min-w-11/);
  });
  it("narrow: icon only (the text is hidden below sm); wide: icon and text; no separate row, no fixed widths", () => {
    const out = html([goal("a")]);
    expect(out).toContain("<svg");
    expect(out).toMatch(/hidden[^"]*sm:inline[^>]*>See all goals</);
    expect(out).not.toContain("w-full sm:w-auto");
    expect(out).not.toMatch(/data-testid="goal-header"[^>]*w-\[/);
  });
  it("the badge is shown only when N > 0, informational (not a link), next to the button", () => {
    const withNew = renderToStaticMarkup(<MemoryRouter><GoalTrackerView goals={[goal("a")]} summary={summary} newIds={new Set(["a"])} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} /></MemoryRouter>);
    expect(withNew).toMatch(/<span[^>]*data-testid="goal-badge"[^>]*>1 new<\/span>/);
    const none = renderToStaticMarkup(<MemoryRouter><GoalTrackerView goals={[]} summary={summary} newIds={new Set()} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} /></MemoryRouter>);
    expect(none).not.toContain('data-testid="goal-badge"');
  });
  it("an empty deck (All caught up): still exactly one See all goals link, the one in the header", () => {
    expect(links(html([]))).toHaveLength(1);
  });
});

describe("F-719 the average shows on the Goals page card, not on the Home card", () => {
  const g = { id: "water", area: "hydration", label: "Water", state: "slipping", sentence: "Water 2.5 L: reached on 1 of the last 7 days", title: "2.5 L a day", result: "1 of 7 days · today 1.5 L", resultAvg: "1 of 7 days · avg 0.9 L · today 1.5 L", avg: { text: "0.9 L", n: 4, detail: "Average 0.9 L, 37% of your 2.5 L goal" }, avgAria: ", average 0.9 L over 4 days with data", nudge: "", route: "/x", visual: { type: "dots", days: [] } };
  it("Home card: the short result, no average, but the screen-reader text says how it is made", () => {
    const out = html([g]);
    expect(out).toContain("1 of 7 days · today 1.5 L");
    expect(out).not.toContain("avg 0.9 L");
    expect(out).toContain("average 0.9 L over 4 days with data");
  });
  it("Goals page card: the line with the average, wrapping, and the average against the goal", async () => {
    const { GoalCard } = await import("../src/components/GoalTrackerView.jsx");
    const out = renderToStaticMarkup(<MemoryRouter><GoalCard list goal={g} index={0} total={1} isNew={false} onUnsnooze={() => {}} /></MemoryRouter>);
    expect(out).toContain("1 of 7 days · avg 0.9 L · today 1.5 L");
    expect(out).toContain("Average 0.9 L, 37% of your 2.5 L goal");
    expect(out).toContain("average 0.9 L over 4 days with data");
  });
});

describe("F-723 the almost chip and the reason line", () => {
  const g = { id: "calories", area: "nutrition", label: "Calories", state: "almost", sentence: "s", title: "Under 1,606 kcal a day", result: "4 of 7 days", reason: "Average 1,650 kcal, over your limit; over it on 3 of 6 days", nudge: "", route: "/x", visual: { type: "dots", days: [] } };
  it("shows the chip text Almost and the reason (the Home header no longer has counts, F-733)", () => {
    const out = renderToStaticMarkup(<MemoryRouter><GoalTrackerView goals={[g]} summary={{ good: 1, total: 9, counts: { almost: 2 }, headline: "", sub: "", worst: { label: "Water" } }} newIds={new Set()} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} /></MemoryRouter>);
    expect(out).toContain("Almost");
    expect(out).toContain("Average 1,650 kcal, over your limit; over it on 3 of 6 days");
    expect(out).not.toMatch(/1 of 9 on track/); expect(out).not.toContain("Water slipping");
  });
});

describe("F-725 an on-track supplement card has green bars, not the waiting colour", () => {
  const g = (state) => ({ id: "supplements", area: "supplements", label: "Supplements", state, sentence: "s", title: "Vitamin d3", result: "On time 1 of 1 week", nudge: "", route: "/x", visual: { type: "steps", total: 4, done: 1, expected: 1 } });
  it("on track: the filled bar is emerald and the others neutral; waiting: indigo", () => {
    const on = html([g("onTrack")]);
    expect(on).toContain("bg-emerald-500");
    expect(on).toContain("bg-gray-200");
    const bars = on.match(/<ul[^>]*aria-label="1 of 4 sessions"[^>]*>.*?<\/ul>/)[0];
    expect(bars).not.toContain("indigo");
    expect(html([g("waiting")]).match(/<ul[^>]*aria-label="1 of 4 sessions"[^>]*>.*?<\/ul>/)[0]).toContain("bg-indigo-400");
  });
});
