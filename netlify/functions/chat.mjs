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

export const config = { path: ['/api/v1/conversations', '/api/v1/conversations/*'] };

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const fail = (status, code, message, headers) => json(status, { error: { code, message } }, headers);

async function handleMessage(req, context, uid) {
  if (!hasAI()) return fail(503, 'unavailable', 'The assistant is not configured yet.');
  let body;
  try { body = await req.json(); } catch { return fail(400, 'invalid_request', 'Invalid JSON body'); }

  const content = body?.content || {};
  const attachments = Array.isArray(content.attachments) ? content.attachments : [];
  const bad = checkUserContent({ text: content.text, attachments });
  if (bad) return fail(attachments.some((a) => String(a?.data || '').length > LIMITS.imageBase64) ? 413 : 400, attachments.some((a) => String(a?.data || '').length > LIMITS.imageBase64) ? 'payload_too_large' : 'invalid_request', bad);
  const domain = isDomain(body?.domain) ? body.domain : null;

  const quota = await consumeQuota({ uid, ip: context?.ip }).catch((err) => { console.error('Quota check failed, allowing request:', err.message); return null; });
  if (quota) return fail(429, 'rate_limited', quota, { 'Retry-After': '3600' }); // the same daily AI allowance as the other lookups

  // The model reads words into slots; it never picks the next question. A failed model call is a 502, not a made-up answer.
  const complete = async ({ prompt, attachments: photos = [] }) => {
    const parts = [{ text: prompt }, ...photos.map((a) => ({ inlineData: { data: a.data, mimeType: a.mimeType } }))];
    const out = await generate({ parts, label: 'chat', budgetMs: 12000, parse: (text) => extractJsonFromText(text) });
    if (!out) throw new Error('model unavailable');
    return out;
  };
  try {
    const message = await runChat({ domain, content: { text: content.text, attachments }, flow: body?.flow, context: { today: String(body?.context?.today || '').slice(0, 10) } }, { parser: createLlmParser({ complete }) });
    return message ? json(200, { message }) : fail(502, 'unavailable', 'The assistant is unavailable, please try again.');
  } catch (err) {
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
