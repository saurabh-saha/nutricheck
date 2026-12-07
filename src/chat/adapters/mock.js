// The offline adapter: the same flows as the real assistant, read by rules instead of a model, so it is deterministic
// and needs no key. Use it in tests, in development and as the fallback when no server is configured.
import { createFlowAdapter } from "./flow.js";
import { createRulesParser } from "../flows/rules.js";

/** `delay` (ms) imitates thinking time; tests pass 0. */
export const createMockAdapter = ({ delay = 450 } = {}) => createFlowAdapter({ parser: createRulesParser(), delay, name: "mock" });
