// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { adviceNote, highCholesterol } from "../src/utils/goalAdvice.js";
import AdviceSheet from "../src/components/AdviceSheet.jsx";
import widgetSrc from "../src/widgets/GoalTrackerWidget.jsx?raw";
import heroSrc from "../src/components/GoalHero.jsx?raw";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const G = (id, state, extra = {}) => ({ id, label: id, state, ...extra });

describe("F-763 adviceNote", () => {
  const goals = [G("water", "slipping", { goalLine: "2.5 L per day" }), G("mind", "slipping"), G("training", "slipping", { goalLine: "4 sessions a week" }), G("omega3", "almost"),
    G("calories", "onTrack"), G("supplements", "onTrack", { title: "Vitamin D3" }), G("saturatedFat", "onTrack"), G("sugar", "onTrack")];
  it("the CTO's case: focus on water, meditation, training, omega-3; going well calories, vitamin D, saturated fat and sugar", () => {
    const n = adviceNote(goals);
    expect(n.focus.map((f) => f.id)).toEqual(["water", "mind", "training", "omega3"]);
    expect(n.focus[0].text).toBe("Drink water regularly. Aim for about 2.5 L a day.");
    expect(n.focus[1].text).toBe("Take a few minutes to meditate, ideally every day.");
    expect(n.focus[2].text).toBe("Work out more often. Aim for 4 sessions a week.");
    expect(n.focus[3].text).toBe("Include omega-3 foods such as fish, walnuts or flaxseed. They support heart health.");
    expect(n.top3).toEqual(["Drink water regularly", "Take a few minutes for your mind", "Exercise"]);
    expect(n.good).toEqual(["Your calorie intake is on track.", "Your Vitamin D3 is looking good.", "Saturated fat and sugar are under control."]);
  });
  it("cholesterol is only mentioned when a health result shows it high", () => {
    expect(highCholesterol(goals)).toBe(false);
    const withLdl = [...goals, G("health", "slipping", { label: "LDL cholesterol" })];
    expect(highCholesterol(withLdl)).toBe(true);
    expect(adviceNote(withLdl).focus.find((f) => f.id === "omega3").text).toContain("can help lower bad cholesterol");
    expect(adviceNote(withLdl).focus.find((f) => f.id === "health").text).toBe("Keep working on LDL cholesterol.");
    expect(highCholesterol([G("health", "slipping", { label: "HbA1c" })])).toBe(false);
    expect(highCholesterol([], [{ name: "LDL", high: true }])).toBe(true);
    expect(JSON.stringify([adviceNote(goals).focus, adviceNote(goals).good])).not.toMatch(/cholesterol/);
  });
  it("every slipping goal, then almost, uncapped; top 3 capped; other goal kinds", () => {
    const many = ["sugar", "saturatedFat", "calories", "supplements", "weight"].map((id) => G(id, "slipping"));
    const n = adviceNote(many);
    expect(n.focus.map((f) => f.text)).toEqual(["Go easier on sugar.", "Go easier on saturated fat (fried food, butter, ghee, red meat).", "Keep your calories within your limit.", "Take your supplements as scheduled.", "Do your weekly weigh-in."]);
    expect(n.top3).toHaveLength(3);
  });
  it("all on track: an encouraging first line; nothing started: how to begin; going well is grouped, max 3 then 'And more.'", () => {
    const ok = adviceNote([G("calories", "onTrack"), G("water", "done"), G("training", "onTrack"), G("mind", "onTrack"), G("weight", "onTrack")]);
    expect(ok.intro).toMatch(/on track/); expect(ok.focus).toEqual([]); expect(ok.top3).toEqual([]);
    expect(ok.good).toEqual(["Your calorie intake is on track.", "Your water intake is on track.", "Your training is on track.", "And more."]);
    expect(adviceNote([G("water", "notStarted"), G("mind", "notStarted")]).intro).toBe("Start by logging a meal, a glass of water or a workout.");
    expect(adviceNote([]).intro).toBe("Start by logging a meal, a glass of water or a workout.");
    expect(adviceNote([G("supplements", "onTrack")]).good).toEqual(["Your supplements are looking good."]);
    expect(adviceNote([G("supplements", "onTrack", { title: "Vitamin d3 60k capsule" }), G("sugar", "onTrack")]).good).toEqual(["Your Vitamin d3 is looking good.", "Sugar is under control."]);
  });
});

describe("F-763 the Your week sheet", () => {
  let host, root;
  afterEach(() => { act(() => root?.unmount()); host?.remove(); document.body.innerHTML = ""; });
  it("opens as a dialog titled Your week with both sections and the footer; the wiring is on Goals and beside the Home heading", async () => {
    host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
    await act(async () => root.render(<AdviceSheet goals={[G("water", "slipping"), G("calories", "onTrack")]} onClose={() => {}} />));
    const d = document.querySelector('[role="dialog"]');
    expect(d.textContent).toContain("Your week"); expect(d.textContent).toContain("This week, focus on"); expect(d.textContent).toContain("Going well");
    expect(d.textContent).toContain("Drink water regularly."); expect(d.textContent).toContain("Your calorie intake is on track."); expect(d.textContent).toContain("General wellbeing tips, not medical advice.");
    expect(heroSrc).toContain("Stethoscope"); expect(heroSrc).toContain("This week's advice");
    expect(widgetSrc).toContain("Stethoscope"); expect(widgetSrc).toContain("<AdviceSheet");
  });
});
