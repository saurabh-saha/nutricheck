/* global process */
// The same scripted conversations as chatFlows.test.js, against the real model. Skipped unless a key is set:
//   GEMINI_API_KEY=... npx vitest run tests/chatFlows.live.test.js      (or GROQ_API_KEY)
// The engine is the same; only the parser is the model, so these check that the model reads the words into the right slots.
import { describe, it } from "vitest";
import { handleMessage, createLlmParser } from "../src/chat/index.js";
import { extractJsonFromText } from "../src/utils/extractJson.js";
import { SCRIPTS, play } from "./helpers/chatScripts.js";

const live = Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);

describe.skipIf(!live)("flow scripts against the real model", () => {
  for (const script of SCRIPTS) {
    it(script.name, async () => {
      const { generate } = await import("../netlify/lib/ai.mjs");
      const parser = createLlmParser({ complete: async ({ prompt }) => {
        const out = await generate({ parts: [{ text: prompt }], label: "chat-live", budgetMs: 20000, parse: (t) => extractJsonFromText(t) });
        if (!out) throw new Error("model unavailable");
        return out;
      } });
      let flow = null;
      const send = async (text) => { const turn = await handleMessage({ domain: script.domain, content: { text }, flow, context: { today: "2026-01-01" } }, { parser }); flow = turn.flow || flow; return turn; };
      const { entries, problems } = await play(script, send);
      script.expect(entries);
      if (problems.length) throw new Error(problems.join("; "));
    }, 120000);
  }
});
