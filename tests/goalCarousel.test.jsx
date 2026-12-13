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
  it("the header keeps the full counts whatever the deck holds", () => {
    expect(html([])).toContain("1 of 1 on track");
  });
});
