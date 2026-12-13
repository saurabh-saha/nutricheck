// "Your week" (F-763): plain, warm advice built from the goal states by fixed rules. No network, no AI. General wellbeing wording only.
import { actionFor } from "./goalTracker.js";

const GOOD = ["onTrack", "done"];
const HIGH_CHOLESTEROL = /\b(ldl|cholesterol)\b/i;

/** Does the person's health data show a cholesterol marker above its goal? From the Health result goals in `goals` (a goal not reached), or `markers` [{ name, high }]. Never guessed. */
export function highCholesterol(goals, markers = []) {
  if ((markers || []).some((m) => m?.high && HIGH_CHOLESTEROL.test(m.name || ""))) return true;
  return (goals || []).some((g) => g.id === "health" && HIGH_CHOLESTEROL.test(g.label || "") && g.state !== "done" && g.state !== "waiting");
}

/** One focus sentence for a goal that is slipping or almost. */
function focusText(g, cholesterol) {
  switch (g.id) {
    case "water": { const m = /([\d.,]+\s*(?:L|ml))/i.exec(g.goalLine || ""); return `Drink water regularly.${m ? ` Aim for about ${m[1]} a day.` : ""}`; }
    case "mind": return "Take a few minutes to meditate, ideally every day.";
    case "training": { const m = /(\d+)\s+session/.exec(g.goalLine || g.title || ""); return `Work out more often.${m ? ` Aim for ${m[1]} sessions a week.` : ""}`; }
    case "omega3": return `Include omega-3 foods such as fish, walnuts or flaxseed. They support heart health${cholesterol ? " and can help lower bad cholesterol" : ""}.`;
    case "sugar": return "Go easier on sugar.";
    case "saturatedFat": return "Go easier on saturated fat (fried food, butter, ghee, red meat).";
    case "calories": return "Keep your calories within your limit.";
    case "supplements": return "Take your supplements as scheduled.";
    case "weight": return "Do your weekly weigh-in.";
    default: return `Keep working on ${g.label || "this goal"}.`;
  }
}

const GOOD_TEXT = {
  calories: "Your calorie intake is on track.", water: "Your water intake is on track.", training: "Your training is on track.", mind: "Your mind time is on track.",
  omega3: "Your omega-3 intake is on track.", weight: "Your weight check-ins are on track.",
};

/** The "going well" sentences: grouped by theme (food first), at most 3, then "And more." */
function goodSentences(good) {
  const ids = new Set(good.map((g) => g.id));
  const out = [];
  if (ids.has("calories")) out.push(GOOD_TEXT.calories);
  if (ids.has("supplements")) { const s = good.find((g) => g.id === "supplements"); const name = String(s?.title || "").replace(/\s+\d+\s*[a-z]*\b.*$/i, "").trim(); out.push(name && name !== "Take as scheduled" ? `Your ${name} is looking good.` : "Your supplements are looking good."); }
  const limits = [ids.has("saturatedFat") && "Saturated fat", ids.has("sugar") && "sugar"].filter(Boolean);
  if (limits.length) out.push(limits.length === 2 ? "Saturated fat and sugar are under control." : `${limits[0][0].toUpperCase()}${limits[0].slice(1)} is under control.`);
  for (const id of ["omega3", "water", "training", "mind", "weight"]) if (ids.has(id)) out.push(GOOD_TEXT[id]);
  for (const g of good) if (g.id === "health") out.push(`${g.label} is on track.`);
  return out.length > 3 ? [...out.slice(0, 3), "And more."] : out;
}

/**
 * adviceNote(goals, profile, markers) -> { focus: [{ id, text }], good: [text], top3: [text], intro }
 * focus: every slipping goal, then every almost one, worst first (the order of `goals`), uncapped. top3: the first three short imperative phrases (the F-762 ACTION_TEXT).
 * With nothing started, `intro` says how to begin; with everything on track it is an encouraging line.
 */
export function adviceNote(goals, profile = null, markers = []) {
  const list = goals || [];
  const cholesterol = Boolean(profile?.highCholesterol) || highCholesterol(list, markers); // `profile.highCholesterol`: an explicit flag, never guessed
  const needs = [...list.filter((g) => g.state === "slipping"), ...list.filter((g) => g.state === "almost")];
  const good = list.filter((g) => GOOD.includes(g.state));
  const started = list.some((g) => g.state !== "notStarted" && g.state !== "waiting");
  const intro = !list.length || !started ? "Start by logging a meal, a glass of water or a workout." : !needs.length ? "Everything is on track this week. Well done, keep it up." : "";
  return {
    focus: needs.map((g) => ({ id: g.id, text: focusText(g, cholesterol) })),
    good: goodSentences(good),
    top3: needs.slice(0, 3).map(actionFor),
    intro,
    cholesterol,
  };
}
