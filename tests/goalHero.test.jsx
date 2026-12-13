// F-734: the Goals hero (ring, number, sentence, text equivalent) and the chip values.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { act } from "react";
import GoalHero from "../src/components/GoalHero.jsx";
import { heroLabel, heroSentence, chipMini, summarize } from "../src/utils/goalTracker.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const G = (id, label, state, extra = {}) => ({ id, label, state, ...extra });
const cto = summarize([G("water", "Water", "slipping"), G("mind", "Mind", "almost"), G("omega3", "Omega-3", "almost"), ...["cal", "w", "s", "sat", "sug"].map((i) => G(i, i, "onTrack")), G("t", "Training", "almost")].slice(0, 9));
const out = (s) => renderToStaticMarkup(<GoalHero summary={s} />);

describe("F-734 hero", () => {
  it("the big number is on track over total, the sentence names the worst slipping goal, the text equivalent lists the counts", () => {
    const s = summarize([G("water", "Water", "slipping"), G("a", "A", "almost"), G("b", "B", "almost"), ...["c", "d", "e", "f", "g"].map((i) => G(i, i, "onTrack")), G("h", "H", "almost")]);
    expect(heroLabel({ ...s, counts: { ...s.counts, almost: 2 }, good: 5 })).toBe("5 of 9 goals on track, 2 almost, 1 slipping");
    const html = out({ ...s, counts: { ...s.counts, almost: 2, onTrack: 5 }, good: 5, total: 9 });
    expect(html).toMatch(/data-testid="hero-number"[^>]*>5\/9</);
    expect(html).toContain("Water needs you today");
    expect(html).toContain('aria-label="5 of 9 goals on track, 2 almost, 1 slipping"');
    expect(html).toContain("This week");
    expect(cto.total).toBeGreaterThan(0);
  });
  it("sentences by state: slipping names the goal, almost counts them, all green is friendly, nothing logged says log today", () => {
    expect(heroSentence(summarize([G("w", "Water", "slipping")]))).toBe("Water needs you today");
    expect(heroSentence(summarize([G("a", "A", "almost"), G("b", "B", "onTrack")]))).toBe("1 goal is almost there");
    expect(heroSentence(summarize([G("a", "A", "almost"), G("b", "B", "almost")]))).toBe("2 goals are almost there");
    expect(heroSentence(summarize([G("a", "A", "onTrack"), G("b", "B", "done")]))).toBe("Everything is on track. Keep it up");
    expect(heroSentence(summarize([G("a", "A", "notStarted")]))).toBe("Log today and this fills in");
  });
  it("the ring has one segment per state present, coloured green, amber, red, grey, and honours reduced motion", () => {
    const html = out(summarize([G("w", "Water", "slipping"), G("a", "A", "almost"), G("b", "B", "onTrack"), G("c", "C", "waiting")]));
    expect(html.match(/data-testid="ring-segment"/g)).toHaveLength(4);
    for (const c of ["stroke-emerald-500", "stroke-amber-500", "stroke-rose-500", "stroke-gray-300"]) expect(html).toContain(c);
    expect(html).toContain("motion-reduce:transition-none");
    expect(html).toContain('aria-hidden="true"'); // the drawing and the number are hidden from screen readers; the role=img label speaks
  });
  it("there is no info button and no explainer link on the hero or the page", async () => {
    const host = document.createElement("div"); document.body.append(host); const root = createRoot(host);
    await act(async () => root.render(<GoalHero summary={summarize([G("w", "Water", "slipping")])} />));
    expect(host.querySelector('button[aria-label="What do these mean?"]')).toBeNull();
    expect(host.textContent).not.toContain("What do these mean");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    act(() => root.unmount()); host.remove();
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
