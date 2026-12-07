// An adapter built on the flow engine: it speaks the same contract as the HTTP server (docs/chat-api.md) but runs the flow
// itself. With the rules parser it is the offline/mock adapter; the Netlify function runs the very same thing with the model parser.
import { isDomain, sanitizeTurn, DOMAINS } from "../schema.js";
import { flowFor, runFlow } from "../flows/index.js";

export const detectDomain = (t) => {
  const label = DOMAINS.find((d) => d.label.toLowerCase() === t.trim().toLowerCase());
  if (label) return label.id;
  if (/\b(water|glass(es)?|bottle|litres?|liters?|ml|hydrat|drank|drink)\b/.test(t) && !/\bmilk\b/.test(t)) return "hydration";
  if (/\b(meditat|mindful|breath|calm|zen)/.test(t)) return "mind";
  if (/\b(workout|work out|ran|run|running|jog|gym|walk|walked|cycl|bike|swim|lift|exercise|yoga|hiit|push-?ups?|squats?|cardio|bench|sets?|reps?)\b/.test(t)) return "body";
  if (/\b(ate|eat|eaten|had|food|meal|breakfast|lunch|dinner|snack|calories|pizza|roti|rice|egg|banana)\b/.test(t)) return "nutrition";
  return null;
};

/** The one place a message becomes a turn, shared by the mock adapter and any server: choose the area, run its flow. */
export async function handleMessage({ domain, content = {}, flow, context }, { parser }) {
  const text = content.text || "";
  const d = isDomain(domain) ? domain : detectDomain(text.toLowerCase());
  if (!isDomain(domain) && d && DOMAINS.some((x) => x.label.toLowerCase() === text.trim().toLowerCase())) {
    return { type: "message", domain: d, text: "Tell me in a few words what you did." };
  }
  if (!d) return { type: "clarify", text: "I want to put this in the right place.", questions: [{ id: "domain", text: "Which area is this for?", options: DOMAINS.map((x) => x.label) }], suggestions: DOMAINS.map((x) => x.label), requestImage: null };
  const def = flowFor(d);
  const { turn } = await runFlow({ flow: def, state: flow?.id === def.id ? flow.state : undefined, reopen: Boolean(flow?.reopen && flow?.id === def.id), text, attachments: content.attachments || [], parser, context });
  return sanitizeTurn({ domain: d, ...turn }, { domain: d });
}

/** `parser`: { parse(req), estimate?(req) }. `delay` (ms) imitates thinking time; tests pass 0. */
export function createFlowAdapter({ parser, delay = 0, name = "flow" }) {
  const wait = () => (delay ? new Promise((r) => setTimeout(r, delay)) : Promise.resolve());
  return {
    name,
    async createConversation() { return { id: `${name}-${Date.now().toString(36)}` }; },
    async sendMessage(req) {
      await wait();
      const message = await handleMessage(req, { parser });
      return { message };
    },
    async confirm() { return { status: "confirmed" }; },
    async cancel() { return { status: "cancelled" }; },
  };
}
