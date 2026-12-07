// Deterministic first. The flow engine already knows what it is asking, so a chip tap, a bare number, "skip", "same as last set"
// or a short regex answer is read by the rules and the model is not called at all. The model reads only the free text the rules
// could not account for. `stats` counts both, so a test (or a dashboard) can see how often the model was needed.
const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;

export const SHORT_ANSWER_WORDS = 4;

/** Did the rules fully account for this message? Only short answers qualify: a long sentence goes to the model even if the rules found something. */
export function accepts(req, parsed) {
  if (words(req.text) > SHORT_ANSWER_WORDS || req.attachments?.length) return false;
  const asked = new Set(req.fields.filter((f) => f.answering).map((f) => f.slot));
  const answered = Object.keys(parsed.values || {}).some((k) => asked.has(k));
  return answered || Boolean(parsed.yes || parsed.no || parsed.skip || parsed.change || parsed.edits?.length);
}

export function createHybridParser({ rules, llm, stats = { deterministic: 0, model: 0 } }) {
  return {
    name: "hybrid",
    stats,
    async parse(req) {
      const r = await rules.parse(req);
      if (accepts(req, r)) { stats.deterministic++; return r; }
      stats.model++;
      return llm.parse(req);
    },
    estimate: (req) => llm.estimate?.(req),
  };
}
