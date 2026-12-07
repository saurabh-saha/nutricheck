// Supplement product ideas for one nutrient in one country. Text only; the model sees { nutrient, country, form } and nothing else.
// Needs a signed-in user and a per-user daily limit. Nothing is stored and nothing about the request or answer is logged.
import { checkOrigin, verifyFirebaseUser, consumeQuota, consumeDaily } from '../lib/guard.mjs';
import { generate, hasAI } from '../lib/ai.mjs';
import { suggest, checkRequest } from '../lib/supplementOptions.mjs';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status, code, error) => json(status, { error, code });
const DAILY = Number(process.env.SUPPLEMENT_OPTIONS_DAILY_LIMIT_USER) || 10;

export default async (req, context) => {
  if (!checkOrigin(req)) return fail(403, 'forbidden', 'Forbidden');
  if (req.method !== 'POST') return fail(405, 'bad_request', 'Method not allowed');
  let uid = null;
  try { uid = await verifyFirebaseUser(req); } catch { return fail(401, 'auth', 'Please sign in again.'); }
  if (!uid) return fail(401, 'auth', 'Sign in to see options.');
  let body;
  try { body = await req.json(); } catch { return fail(400, 'bad_request', 'Bad request.'); }
  const bad = checkRequest(body);
  if (bad) return fail(bad.status, bad.code, bad.error);
  if (!hasAI()) return fail(503, 'setup', 'Suggestions are not set up on this server.');
  if (!(await consumeDaily(`supplement-options/${uid}`, DAILY).catch(() => false))) return fail(429, 'limit', 'You have used today\'s suggestions. Try again tomorrow.');
  const blocked = await consumeQuota({ uid, ip: context?.ip }).catch(() => 'Busy right now. Please try again.');
  if (blocked) return fail(429, 'limit', blocked);
  const r = await suggest(body, { generate });
  if (!r.ok) return fail(r.status, r.code, r.error);
  return json(200, { options: r.options });
};
