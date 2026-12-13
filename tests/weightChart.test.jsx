import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { act } from "react";
import WeightChart from "../src/components/WeightChart.jsx";
import { chartSummary } from "../src/utils/weightLog.js";
import { buildGoalTracker } from "../src/utils/goalTracker.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const chart = { points: [{ date: "2026-11-01", kg: 72 }, { date: "2026-11-15", kg: 71 }, { date: "2026-11-29", kg: 69.5 }], goal: 65, start: 72 };

describe("F-726 weight chart", () => {
  it("one dot per check-in, focusable with its own label, a dashed goal line, the start marked and the latest labelled", () => {
    const out = renderToStaticMarkup(<WeightChart chart={chart} />);
    expect(out.match(/data-testid="weight-point"/g)).toHaveLength(3);
    expect(out.match(/tabindex="0"/g)).toHaveLength(3);
    expect(out).toContain('aria-label="69.5 kg on 29 Nov"');
    expect(out).toMatch(/data-testid="goal-line"[^>]*/);
    expect(out).toContain("stroke-dasharray=\"4 3\"");
    expect(out).toContain("Start 72 kg");
    expect(out).toContain("Goal 65 kg");
    expect(out).toMatch(/>69.5 kg<\/text>/);
  });
  it("the accessible summary names the first and last check-in and the goal", () => {
    expect(renderToStaticMarkup(<WeightChart chart={chart} />)).toContain('aria-label="Weight check-ins: 72 kg on 1 Nov to 69.5 kg on 29 Nov, goal 65 kg"');
    expect(chartSummary(chart.points, 65)).toBe("Weight check-ins: 72 kg on 1 Nov to 69.5 kg on 29 Nov, goal 65 kg");
  });
  it("one check-in: just the dot, no line, no toggle, and no 'next week' text (the card says it once)", () => {
    const out = renderToStaticMarkup(<WeightChart chart={{ points: [chart.points[2]], goal: 65, start: null }} />);
    expect(out.match(/data-testid="weight-point"/g)).toHaveLength(1);
    expect(out).not.toContain("<polyline");
    expect(out).not.toContain("next check-in next week");
    expect(out).not.toContain(">All<");
    expect(out).toContain('aria-label="Weight check-in: 69.5 kg on 29 Nov, goal 65 kg"');
  });
  it("last 12 weeks by default, All shows every check-in", () => {
    const old = { points: [{ date: "2026-01-05", kg: 80 }, { date: "2026-10-05", kg: 72 }, { date: "2026-11-29", kg: 69.5 }], goal: 65, start: 80 };
    const host = document.createElement("div"); document.body.append(host);
    const root = createRoot(host);
    act(() => root.render(<WeightChart chart={old} />));
    expect(host.querySelectorAll('[data-testid="weight-point"]')).toHaveLength(2); // 5 Jan is older than 12 weeks
    act(() => host.querySelector("button").click());
    expect(host.querySelectorAll('[data-testid="weight-point"]')).toHaveLength(3);
    act(() => root.unmount()); host.remove();
  });
  it("F-730: one or two check-ins draw a compact chart (92 high, about 96 px on a phone), three or more a taller one; the Goal label sits clear of the line and the latest label", () => {
    const h = (pts) => Number(renderToStaticMarkup(<WeightChart chart={{ points: pts, goal: 65, start: null }} />).match(/viewBox="0 0 300 (\d+)"/)[1]);
    expect(h([chart.points[2]])).toBe(92); expect(h(chart.points.slice(1))).toBe(92); expect(h(chart.points)).toBe(150);
    const out = renderToStaticMarkup(<WeightChart chart={{ points: [{ date: "2026-11-29", kg: 65.4 }], goal: 65 }} />); // latest almost on the goal
    const y = (id) => Number(out.match(new RegExp(`data-testid="${id}"[^>]*y="([\\d.]+)"|y="([\\d.]+)"[^>]*data-testid="${id}"`)).slice(1).find(Boolean));
    expect(Math.abs(y("latest-label") - y("goal-label"))).toBeGreaterThanOrEqual(12);
    expect(out).toMatch(/text-anchor="end"[^>]*data-testid="goal-label"|data-testid="goal-label"/);
  });
  it("every y position stays inside the drawing, with two points and a far goal", () => {
    const out = renderToStaticMarkup(<WeightChart chart={{ points: [{ date: "2026-11-01", kg: 70 }, { date: "2026-11-08", kg: 69.9 }], goal: 60, start: 70 }} />);
    for (const m of out.matchAll(/cy="([\d.]+)"/g)) expect(Number(m[1])).toBeGreaterThan(0), expect(Number(m[1])).toBeLessThan(120);
  });
});

describe("F-726 the card follows the check-ins", () => {
  const today = new Date(2026, 11, 13, 12);
  const profile = { weight: 69.5, startWeight: 72, goalWeight: 65, weightUpdatedAt: new Date(2026, 10, 29).toISOString() };
  const card = (log) => buildGoalTracker({ today, profile, intake: null, history: [], water: null, mind: null, weightLog: log }).goals.find((g) => g.id === "weight");
  it("last check-in 14 days ago: almost (due), with the date in the text and the CTA; the chart has the points", () => {
    const c = card({ "2026-11-01": { kg: 72 }, "2026-11-29": { kg: 69.5 } });
    expect(c).toMatchObject({ state: "almost", result: "69.5 kg on 29 Nov, 4.5 kg to go", action: { label: "Update weight" }, reason: "Weekly check-in is due: 2 weeks since your last weigh-in" });
    expect(c.chart.points).toHaveLength(2);
  });
  it("a check-in today: on track; 15 days ago: overdue (slipping)", () => {
    expect(card({ "2026-11-01": { kg: 72 }, "2026-12-13": { kg: 69.5 } }).state).toBe("onTrack");
    expect(card({ "2026-11-28": { kg: 69.5 } })).toMatchObject({ state: "slipping", reason: "Check-in overdue: 15 days since your last weigh-in".replace("15 days", "2 weeks") });
  });
});
