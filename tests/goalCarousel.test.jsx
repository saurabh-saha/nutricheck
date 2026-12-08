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
