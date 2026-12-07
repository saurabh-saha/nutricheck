// The NutriCheck chat API (docs/chat-api.md) on a Netlify Function: the model proxy for the in-app assistant.
// Stateless: the client sends the recent history with every message, so nothing is stored here.
// The conversation follows explicit flows (src/chat/flows): the engine decides what to ask, and the model only reads the person's words into the current slots.
// The model key lives only in Netlify env vars (GEMINI_API_KEY / GROQ_API_KEY); the browser never sees it.
import { extractJsonFromText } from '../../src/utils/extractJson.js';
import { checkOrigin, verifyFirebaseUser, consumeQuota } from '../lib/guard.mjs';
import { generate, hasAI } from '../lib/ai.mjs';
import { checkUserContent, isDomain, LIMITS } from '../../src/chat/schema.js';
import { handleMessage as runChat } from '../../src/chat/adapters/flow.js';
import { createLlmParser } from '../../src/chat/flows/llm.js';
import { createHybridParser } from '../../src/chat/flows/hybrid.js';
import { createRulesParser } from '../../src/chat/flows/rules.js';
import { chatBudget, addChatSpend } from '../lib/chatBudget.mjs';

export const config = { path: ['/api/v1/conversations', '/api/v1/conversations/*'] };

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const fail = (status, code, message, headers, extra = {}) => json(status, { error: { code, message, ...extra } }, headers);

// Thrown inside the parser when the model is needed but the person may not use it now (budget or daily allowance).
class Blocked extends Error { constructor(res) { super('blocked'); this.res = res; } }
const budgetBlock = (b) => new Blocked(fail(429, 'daily_budget_exceeded', "You've used today's AI help. It resets tomorrow.", { 'Retry-After': String(Math.max(1, Math.ceil((Date.parse(b.resetsAt) - Date.now()) / 1000))) }, { resetsAt: b.resetsAt, remainingPct: 0 }));
const budgetInfo = (b) => ({ remainingPct: b.remainingPct, resetsAt: b.resetsAt });

async function handleMessage(req, context, uid) {
  if (!hasAI()) return fail(503, 'unavailable', 'The assistant is not configured yet.');
  let body;
  try { body = await req.json(); } catch { return fail(400, 'invalid_request', 'Invalid JSON body'); }

  const content = body?.content || {};
  const attachments = Array.isArray(content.attachments) ? content.attachments : [];
  const bad = checkUserContent({ text: content.text, attachments });
  if (bad) return fail(attachments.some((a) => String(a?.data || '').length > LIMITS.imageBase64) ? 413 : 400, attachments.some((a) => String(a?.data || '').length > LIMITS.imageBase64) ? 'payload_too_large' : 'invalid_request', bad);
  const domain = isDomain(body?.domain) ? body.domain : null;

  // The model is only called for free text the rules could not read (see flows/hybrid.js), so the allowance and the daily
  // budget are checked, and spent, at the first model call of a request. Chips, numbers and "skip" never touch either.
  const who = { uid, ip: context?.ip };
  let gated = false, status = null;
  const gate = async () => {
    if (gated) return;
    status = await chatBudget(who);
    if (status.exhausted) throw budgetBlock(status);
    const quota = await consumeQuota(who).catch((err) => { console.error('Quota check failed, allowing request:', err.message); return null; });
    if (quota) throw new Blocked(fail(429, 'rate_limited', quota, { 'Retry-After': '3600' })); // the same daily AI allowance as the other lookups
    gated = true;
  };
  // The model reads words into slots; it never picks the next question. A failed model call is a 502, not a made-up answer.
  const complete = async ({ prompt, attachments: photos = [] }) => {
    await gate();
    const parts = [{ text: prompt }, ...photos.map((a) => ({ inlineData: { data: a.data, mimeType: a.mimeType } }))];
    const out = await generate({ parts, label: 'chat', budgetMs: 12000, withMeta: true, parse: (text) => extractJsonFromText(text) });
    status = await addChatSpend(who, { ...out.usage, model: out.model, images: photos.length }).catch((err) => { console.error('Could not record chat spend:', err.message); return status; });
    if (!out.value) throw new Error('model unavailable');
    return out.value;
  };
  try {
    const parser = createHybridParser({ rules: createRulesParser(), llm: createLlmParser({ complete }) });
    const message = await runChat({ domain, content: { text: content.text, attachments }, flow: body?.flow, context: { today: String(body?.context?.today || '').slice(0, 10) } }, { parser });
    if (!message) return fail(502, 'unavailable', 'The assistant is unavailable, please try again.');
    status = status || await chatBudget(who);
    return json(200, { message, budget: budgetInfo(status) }, { 'X-Chat-Budget-Remaining': String(status.remainingPct) });
  } catch (err) {
    if (err instanceof Blocked) return err.res;
    console.error('chat flow failed:', err.message);
    return fail(502, 'unavailable', 'The assistant is unavailable, please try again.');
  }
}

export default async (req, context) => {
  if (!checkOrigin(req)) return fail(403, 'unauthorized', 'Forbidden');
  const path = new URL(req.url).pathname.replace(/^\/api\/v1/, '').replace(/\/+$/, '');

  let uid = null;
  try { uid = await verifyFirebaseUser(req); } catch { return fail(401, 'unauthorized', 'Your session expired. Please sign in again.'); }

  if (req.method === 'POST' && path === '/conversations') return json(201, { id: crypto.randomUUID(), createdAt: new Date().toISOString() });
  const m = path.match(/^\/conversations\/([\w-]{1,64})(?:\/(messages)|\/proposals\/([\w-]{1,64})\/(confirm|cancel))?$/);
  if (!m) return fail(404, 'invalid_request', 'Not found');
  if (req.method === 'POST' && m[2] === 'messages') return handleMessage(req, context, uid);
  // The server keeps no state; confirming or cancelling is acknowledged so the contract is the same for stateful servers.
  if (req.method === 'POST' && m[4]) return json(200, { status: m[4] === 'confirm' ? 'confirmed' : 'cancelled' });
  return fail(405, 'invalid_request', 'Method not allowed');
};
