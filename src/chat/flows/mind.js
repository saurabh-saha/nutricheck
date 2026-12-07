// Mind flow: what kind (meditation, breathing, mindfulness) -> how long -> proposal. The kind is skippable (meditation is assumed).
import { readMinutes } from "./read.js";

const KINDS = ["meditation", "breathing", "mindfulness"];
export default {
  id: "mind", domain: "mind",
  steps: [
    { id: "kind", fields: [{
      slot: "kind", type: "enum", values: KINDS, optional: true, assume: "meditation", assumeNote: "I assumed meditation.", hint: "meditation, breathing or mindfulness",
      ask: () => "What kind of session was it?", chips: ["Meditation", "Breathing", "Mindfulness"],
      read: (t) => (/\bbreath/i.test(t) ? "breathing" : /\bmindful/i.test(t) ? "mindfulness" : /\bmeditat|zen|calm/i.test(t) ? "meditation" : undefined),
    }] },
    { id: "minutes", fields: [{
      slot: "minutes", type: "number", min: 1, max: 600, integer: true, hint: "minutes the session lasted",
      ask: () => "How long did you sit for? (minutes)", help: () => "Just the time, like “10 minutes”.", chips: ["5 min", "10 min", "15 min", "20 min", "30 min"],
      read: (t, { answering }) => readMinutes(t, { answering }),
    }] },
  ],
  async finish(root, { notes = [] }) { return { entries: [{ minutes: root.minutes, kind: root.kind || "meditation" }], text: "Here's your session.", confidence: "high", note: notes.join(" ") || undefined }; },
};
