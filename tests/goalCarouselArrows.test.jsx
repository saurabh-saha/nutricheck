// F-706: both arrows work from every card (first and last included), and the dots stay in step.
// jsdom has no layout, so the geometry of a wide screen is mocked: 4 cards of 576 px in a 1200 px row. The last cards cannot be scrolled to
// their own start (the row stops at its end), which is what used to leave the "Previous goal" arrow on the last card doing nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { GoalTrackerView } from "../src/components/GoalTrackerView.jsx";
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const CARD = 576, GAP = 10, PAD = 12, VIEW = 1200;
const goal = (id) => ({ id, label: id, state: "onTrack", sentence: `${id} goal`, nudge: "Keep it up", route: "/x", visual: { type: "dots", days: [] } });
const summary = { good: 1, total: 1, headline: "1 of 1 goal on track this week", sub: "", worst: null };

const saved = {};
const patch = (obj, name, desc) => { saved[name] = Object.getOwnPropertyDescriptor(obj, name); Object.defineProperty(obj, name, { configurable: true, ...desc }); };
let root, host, scrolls, reduced;
beforeEach(() => {
  scrolls = []; reduced = false;
  const idx = (el) => [...el.parentElement.children].indexOf(el);
  const isTrack = (el) => el.getAttribute?.("aria-roledescription") === "carousel";
  const max = (el) => PAD + el.children.length * CARD + (el.children.length - 1) * GAP + PAD - VIEW;
  patch(HTMLElement.prototype, "offsetLeft", { get() { return isTrack(this) ? 0 : PAD + idx(this) * (CARD + GAP); } });
  patch(HTMLElement.prototype, "clientWidth", { get() { return isTrack(this) ? VIEW : 0; } });
  patch(HTMLElement.prototype, "scrollWidth", { get() { return isTrack(this) ? max(this) + VIEW : 0; } });
  patch(HTMLElement.prototype, "scrollLeft", { get() { return this._sl || 0; }, set(v) { this._sl = v; } });
  Element.prototype.getBoundingClientRect = function () { return { width: CARD, height: 236, left: 0, top: 0, right: CARD, bottom: 236 }; };
  Element.prototype.scrollTo = function ({ left, behavior }) {
    scrolls.push({ left, behavior });
    this._sl = Math.max(0, Math.min(max(this), left)); // the row stops at its end
    this.dispatchEvent(new Event("scroll"));
  };
  window.matchMedia = (q) => ({ matches: q.includes("reduce") ? reduced : false, addEventListener() {}, removeEventListener() {} });
  vi.useFakeTimers();
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove(); vi.useRealTimers();
  for (const [n, d] of Object.entries(saved)) d ? Object.defineProperty(HTMLElement.prototype, n, d) : delete HTMLElement.prototype[n];
});

const mount = async () => { await act(async () => { root.render(<MemoryRouter><GoalTrackerView goals={[goal("a"), goal("b"), goal("c")]} summary={summary} newIds={new Set()} next="tomorrow" onSeen={() => {}} onSnooze={() => {}} /></MemoryRouter>); }); };
const prev = () => host.querySelector('button[aria-label="Previous goal"]');
const next = () => host.querySelector('button[aria-label="Next goal"]');
const selected = () => [...host.querySelectorAll('[role="tab"]')].findIndex((t) => t.getAttribute("aria-selected") === "true");
const click = async (el) => { await act(async () => { el.click(); }); await act(async () => { vi.advanceTimersByTime(800); }); };

describe("F-706: goal carousel arrows", () => {
  it("has labelled arrows with a 44 px hit area", async () => {
    await mount();
    for (const b of [prev(), next()]) { expect(b.className).toMatch(/h-11/); expect(b.className).toMatch(/w-11/); }
  });
  it("the first card: Previous is disabled (the real start), Next goes to card 2 and the dots follow", async () => {
    await mount();
    expect(selected()).toBe(0);
    expect(prev().disabled).toBe(true);
    expect(next().disabled).toBe(false);
    await click(next());
    expect(selected()).toBe(1);
    expect(prev().disabled).toBe(false);
  });
  it("the last card ('All caught up'): Previous goes back one card every time, all the way to the first", async () => {
    await mount();
    await click(host.querySelectorAll('[role="tab"]')[3]); // jump to the last card by its dot
    expect(selected()).toBe(3);
    expect(next().disabled).toBe(true);   // the real end
    expect(prev().disabled).toBe(false);
    const before = host.querySelector('[aria-roledescription="carousel"]')._sl;
    await click(prev());
    expect(selected()).toBe(2);
    expect(host.querySelector('[aria-roledescription="carousel"]')._sl).toBeLessThan(before); // it really moved
    await click(prev());
    expect(selected()).toBe(1);
    await click(prev());
    expect(selected()).toBe(0);
    expect(prev().disabled).toBe(true);
  });
  it("from dot 2 and 3 both arrows work and the dots stay in sync", async () => {
    await mount();
    await click(host.querySelectorAll('[role="tab"]')[2]);
    expect(selected()).toBe(2);
    await click(next());
    expect(selected()).toBe(3);
    await click(prev());
    expect(selected()).toBe(2);
    await click(prev());
    expect(selected()).toBe(1);
    await click(next());
    expect(selected()).toBe(2);
  });
  it("keyboard: Enter on the arrow works (a button), and the arrow keys on the row move too", async () => {
    await mount();
    const row = host.querySelector('[aria-roledescription="carousel"]');
    await act(async () => { row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); vi.advanceTimersByTime(800); });
    expect(selected()).toBe(1);
    await act(async () => { row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })); vi.advanceTimersByTime(800); });
    expect(selected()).toBe(0);
    expect(prev().tagName).toBe("BUTTON");
  });
  it("with reduced motion the jump is instant (no smooth scroll)", async () => {
    reduced = true;
    await mount();
    await click(next());
    expect(scrolls.at(-1).behavior).toBe("auto");
  });
});
