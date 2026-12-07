// Lab report pieces -> markers (for the person to review). Nothing is stored here and nothing about the content is logged.
// Needs a signed-in user. One report is one "read" against the daily limit (HEALTH_DAILY_LIMIT_USER, default 5) however many pieces it has:
//   POST { action: "begin", jobId }         spends the read (and the app-wide AI cap) once for that report
//   POST { jobId, chunk: { text } | { image: { data, mimeType } } }   reads one piece; needs a begun jobId; pieces are capped per user per day
import { checkOrigin, verifyFirebaseUser, consumeQuota, consumeDaily, firstSeen, wasSeen } from '../lib/guard.mjs';
import { generate, hasAI } from '../lib/ai.mjs';
import { extractChunk, checkChunk } from '../lib/healthExtract.mjs';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status, code, error) => json(status, { error, code });

const DAILY_READS = Number(process.env.HEALTH_DAILY_LIMIT_USER) || 5;
const DAILY_CHUNKS = Number(process.env.HEALTH_DAILY_CHUNKS_USER) || 120;
const validJob = (id) => typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);

export default async (req, context) => {
  if (!checkOrigin(req)) return fail(403, 'forbidden', 'Forbidden');
  if (req.method !== 'POST') return fail(405, 'bad_request', 'Method not allowed');

  let uid = null;
  try { uid = await verifyFirebaseUser(req); } catch { return fail(401, 'auth', 'Please sign in again.'); }
  if (!uid) return fail(401, 'auth', 'Sign in to read a lab report.');
  if (!hasAI()) return fail(503, 'setup', 'Reading reports is not set up on this server.');

  let body;
  try { body = await req.json(); } catch { return fail(400, 'bad_request', 'Bad request.'); }
  if (!validJob(body?.jobId)) return fail(400, 'bad_request', 'Bad request.');
  const jobKey = `health-job/${uid}/${body.jobId}`;

  if (body.action === 'begin') {
    if (await firstSeen(jobKey)) {
      if (!(await consumeDaily(`health/${uid}`, DAILY_READS).catch(() => false))) return fail(429, 'limit', `You can read ${DAILY_READS} reports a day. Try again tomorrow, or add results by hand.`);
      const blocked = await consumeQuota({ uid, ip: context?.ip }).catch(() => 'Busy right now. Please try again.');
      if (blocked) return fail(429, 'limit', blocked);
    }
    return json(200, { ok: true });
  }

  if (!(await wasSeen(jobKey))) return fail(400, 'bad_request', 'Start the report first.');
  const bad = checkChunk(body?.chunk);
  if (bad) return fail(bad.status, bad.code, bad.error);
  if (!(await consumeDaily(`health-chunks/${uid}`, DAILY_CHUNKS).catch(() => false))) return fail(429, 'limit', 'Too many pages read today. Try again tomorrow, or add results by hand.');

  const result = await extractChunk(body.chunk, { generate });
  if (!result.ok) return fail(result.status, result.code, result.error);
  return json(200, { result: result.result });
};
