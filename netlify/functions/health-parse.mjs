// Pasted lab-result TEXT -> markers (for the person to review). Text only, no files. Nothing is stored here and nothing about the
// content is logged. Needs a signed-in user. One paste is one read against the daily limit (HEALTH_DAILY_LIMIT_USER, default 5);
// a retry of the same paste (same pasteId) is not counted twice.
import { checkOrigin, verifyFirebaseUser, consumeQuota, consumeDaily, firstSeen, forget } from '../lib/guard.mjs';
import { generate, hasAI } from '../lib/ai.mjs';
import { parseText, checkText } from '../lib/healthParse.mjs';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status, code, error, extra = {}) => json(status, { error, code, ...extra });

const DAILY_READS = Number(process.env.HEALTH_DAILY_LIMIT_USER) || 5;
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);

export default async (req, context) => {
  if (!checkOrigin(req)) return fail(403, 'forbidden', 'Forbidden');
  if (req.method !== 'POST') return fail(405, 'bad_request', 'Method not allowed');

  let uid = null;
  try { uid = await verifyFirebaseUser(req); } catch { return fail(401, 'auth', 'Please sign in again.'); }
  if (!uid) return fail(401, 'auth', 'Sign in to read your results.');
  if (!hasAI()) return fail(503, 'setup', 'Reading results is not set up on this server.');

  let body;
  try { body = await req.json(); } catch { return fail(400, 'bad_request', 'Bad request.'); }
  if (!validId(body?.pasteId)) return fail(400, 'bad_request', 'Bad request.');
  const bad = checkText(body?.text); // too long or empty: no model call and no read spent
  if (bad) return fail(bad.status, bad.code, bad.error);

  const seenKey = `health-paste/${uid}/${body.pasteId}`;
  if (await firstSeen(seenKey)) {
    // A refused paste must not count as "already read": forget it, so sending it again is refused too.
    const refuse = async (message) => { await forget(seenKey).catch(() => {}); return fail(429, 'limit', message); };
    if (!(await consumeDaily(`health/${uid}`, DAILY_READS).catch(() => false))) return refuse(`You can read ${DAILY_READS} pastes a day. Try again tomorrow, or add results by hand.`);
    const blocked = await consumeQuota({ uid, ip: context?.ip }).catch(() => 'Busy right now. Please try again.');
    if (blocked) return refuse(blocked);
  }

  const result = await parseText(body.text, { generate });
  if (!result.ok) return fail(result.status, result.code, result.error);
  return json(200, { result: result.result });
};
