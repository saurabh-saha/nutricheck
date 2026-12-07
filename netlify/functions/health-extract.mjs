// Lab report -> list of markers (for the person to review). Nothing is stored here and nothing about the content is logged.
// Needs a signed-in user; limited per user per day (HEALTH_DAILY_LIMIT_USER, default 5) and by the global AI cap.
import { checkOrigin, verifyFirebaseUser, consumeQuota, consumeDaily } from '../lib/guard.mjs';
import { generate, hasAI } from '../lib/ai.mjs';
import { extractReport, checkFile } from '../lib/healthExtract.mjs';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const DAILY_PER_USER = Number(process.env.HEALTH_DAILY_LIMIT_USER) || 5;

export default async (req, context) => {
  if (!checkOrigin(req)) return json(403, { error: 'Forbidden' });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  let uid = null;
  try { uid = await verifyFirebaseUser(req); } catch { return json(401, { error: 'Please sign in again.' }); }
  if (!uid) return json(401, { error: 'Sign in to read a lab report.' });
  if (!hasAI()) return json(503, { error: 'Reading reports is not set up on this server.' });

  let body;
  try { body = await req.json(); } catch { return json(400, { error: 'Bad request.' }); }

  const bad = checkFile(body?.file);
  if (bad) return json(bad.status, { error: bad.error });

  const underUserLimit = await consumeDaily(`health/${uid}`, DAILY_PER_USER).catch(() => false);
  if (!underUserLimit) return json(429, { error: `You can read ${DAILY_PER_USER} reports a day. Try again tomorrow, or add results by hand.` });
  const blocked = await consumeQuota({ uid, ip: context?.ip }).catch(() => 'Busy right now. Please try again.');
  if (blocked) return json(429, { error: blocked });

  const result = await extractReport(body?.file, { generate });
  if (!result.ok) return json(result.status, { error: result.error });
  return json(200, { result: result.report });
};
