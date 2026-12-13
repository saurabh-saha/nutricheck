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
