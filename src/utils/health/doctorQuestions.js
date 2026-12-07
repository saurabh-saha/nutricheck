// "Questions for my doctor": a short checklist and a plain-text summary of the out-of-range results to bring to the visit.
// Deterministic text from the results and the rule table. No AI call. The person copies or shares it themselves.
import { COPY } from "./copy.js";
import { supplementIdeas } from "./supplementIdeas.js";
import { hasFoodAngle } from "./rules.js";
import { inSentence } from "./markers.js";

const dirOf = (m) => (m.flag === "low" || (m.low != null && m.value < m.low) ? "low" : "high");
const usual = (m) => (m.low != null && m.high != null ? `usual ${m.low} to ${m.high}` : m.high != null ? `usual up to ${m.high}` : m.low != null ? `usual from ${m.low}` : "no range given");

/** The questions, one list item per out-of-range result (severe first). */
export function doctorQuestions(guidance, markers = []) {
  const ideas = supplementIdeas(markers, []); // which results have a supplement question, whatever is already logged
  const askSupp = new Set(ideas.ideas.map((i) => i.marker.key));
  const out = [];
  for (const n of guidance.notices || []) {
    if (n.level !== "severe" && n.level !== "mention") continue;
    const m = n.marker, name = inSentence(m.name), dir = dirOf(m);
    if (n.level === "severe") { out.push({ key: m.key, level: "severe", questions: [COPY.questions.severe(name)] }); continue; }
    const qs = hasFoodAngle(m.key) ? [COPY.questions.food(name, dir)] : [COPY.questions.meaning(name, dir)];
    if (askSupp.has(m.key)) qs.push(COPY.questions.supplement(name));
    out.push({ key: m.key, level: "mention", questions: qs });
  }
  return out;
}

/** Plain text to paste into a note or message: the out-of-range results, then the questions. No name or other personal detail. */
export function plainSummary(guidance, markers, lastDate) {
  const rows = (guidance.notices || []).filter((n) => n.level === "severe" || n.level === "mention");
  if (!rows.length) return "";
  const lines = [`Lab results to talk about${lastDate ? ` (report of ${lastDate})` : ""}:`];
  for (const n of rows) { const m = n.marker; lines.push(`- ${m.name}: ${m.value}${m.unit ? ` ${m.unit}` : ""} (${usual(m)}), ${dirOf(m)}${n.level === "severe" ? ", well outside the usual range" : ""}`); }
  lines.push("", `${COPY.questions.heading}:`);
  for (const q of doctorQuestions(guidance, markers)) for (const text of q.questions) lines.push(`- ${text}`);
  return lines.join("\n");
}
