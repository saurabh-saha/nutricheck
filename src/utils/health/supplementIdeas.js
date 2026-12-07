// "Worth asking your doctor about": questions that come from the lab results, never advice to start something. A curated rule table, no AI.
// No doses, brands, durations or "take" wording; nothing at all for a severe value (only "talk to your doctor soon"); an idea disappears once
// the person already logs that supplement.
import { flagOf } from "./markers.js";
import { severityOf } from "./severity.js";
import { COPY } from "./copy.js";
import { inSentence } from "./markers.js";

// markers: the lab markers that trigger it, dir: which side, nutrient: the supplement nutrient it relates to, note: an extra plain line.
export const IDEA_RULES = [
  { id: "vitaminD", markers: ["vitamin_d"], dir: "low", nutrient: "vitaminD" },
  { id: "b12", markers: ["vitamin_b12"], dir: "low", nutrient: "b12" },
  { id: "iron", markers: ["ferritin", "iron", "hemoglobin"], dir: "low", nutrient: "iron", note: "iron" },
  { id: "omega3", markers: ["ldl", "triglycerides", "non_hdl", "total_cholesterol"], dir: "high", nutrient: "omega3", note: "omega3" },
  { id: "calcium", markers: ["calcium"], dir: "low", nutrient: "calcium", note: "calcium" },
];

/**
 * markers (latest of each) and the supplements already logged -> { ideas, severe }.
 * ideas: [{ id, nutrient, marker, reason, often, note?, caution }]  severe: [{ marker, text }] (no supplement idea at all).
 */
export function supplementIdeas(markers, supplements = []) {
  const have = new Set((supplements || []).map((s) => s.nutrient));
  const ideas = [], severe = [], seen = new Set();
  for (const rule of IDEA_RULES) {
    const marker = (markers || []).find((m) => rule.markers.includes(m.key) && flagOf(m.value, m.low, m.high) === rule.dir);
    if (!marker) continue;
    if (severityOf(marker).level === "severe") { if (!seen.has(marker.key)) { seen.add(marker.key); severe.push({ marker, text: COPY.ideas.severe }); } continue; }
    if (have.has(rule.nutrient)) continue; // already logged: no need to suggest it
    ideas.push({
      id: rule.id, nutrient: rule.nutrient, marker, reason: COPY.ideas.reason[rule.id === "b12" ? "b12" : rule.id](inSentence(marker.name)),
      often: COPY.ideas.often, note: rule.note ? COPY.ideas[rule.note] : null, caution: ["iron", "vitaminD", "calcium"].includes(rule.nutrient) ? COPY.ideas.caution : null,
    });
  }
  return { ideas, severe };
}
