// The flows, one per area. `flowFor(domain)` is what an adapter or server runs; see docs/chat-api.md ("Flows").
import body from "./body.js";
import nutrition from "./nutrition.js";
import hydration from "./hydration.js";
import mind from "./mind.js";

export const FLOWS = { body, nutrition, hydration, mind };
export const flowFor = (domain) => FLOWS[domain] || null;
export { runFlow, newState, normalizeState, coerceValue, collectFields } from "./engine.js";
export { createRulesParser } from "./rules.js";
export { createHybridParser, accepts } from "./hybrid.js";
export { createLlmParser, buildParsePrompt } from "./llm.js";
export { matchExercise, equipmentFor } from "./exercises.js";
export { kgOf } from "./body.js";
