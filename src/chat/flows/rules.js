// The offline parser: reads a message into the slots of the current question with each field's own `read` hint
// (regexes), no model. It is what the mock adapter runs, so the mock follows exactly the same flows as the real thing.
import { flagsOf, readEdits } from "./read.js";

export function createRulesParser() {
  return {
    name: "rules",
    async parse({ fields, text, data }) {
      const t = String(text || "");
      const values = {};
      for (const f of fields) {
        if (!f.read) continue;
        const v = f.read(t, { answering: f.answering, data });
        if (v !== undefined && v !== null) values[f.slot] = v;
      }
      const flags = flagsOf(t);
      const confirming = fields.some((f) => f.answering && f.type === "yesno" && !f.hint?.includes("another"));
      return { values, ...flags, ...(confirming ? { edits: readEdits(t) } : {}) };
    },
  };
}
