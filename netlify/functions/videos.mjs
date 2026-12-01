// Admin side of the exercise videos in the R2 bucket (readers just fetch <id>.mp4 from the public bucket).
//   GET  ?whoami                       -> { admin: true|false }   (signed in)
//   POST { action: 'upload', id, type, size } -> { url }          a 10-minute signed PUT link for <id>.mp4 (admin)
//   POST { action: 'delete', id }      -> { ok: true }            (admin)
// Admins: ADMIN_EMAILS (comma-separated, verified Firebase email). Bucket keys: R2_* (netlify/lib/r2.mjs).
import { checkOrigin, verifyFirebaseToken } from '../lib/guard.mjs';
import { presignUpload, deleteKey, r2Configured } from '../lib/r2.mjs';
import { EXERCISES } from '../../src/utils/exercises.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const KNOWN = new Set(EXERCISES.map((e) => e.id));
const MAX_BYTES = 30 * 1024 * 1024; // a 10-20 s phone clip is far below this

const admins = () => (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
async function isAdmin(req) {
  const claims = await verifyFirebaseToken(req).catch(() => null);
  return Boolean(claims?.email && claims.email_verified !== false && admins().includes(String(claims.email).toLowerCase()));
}

export default async (req) => {
  if (!checkOrigin(req)) return json(403, { error: 'Forbidden' });
  if (req.method === 'GET') return json(200, { admin: await isAdmin(req) });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
  if (!(await isAdmin(req))) return json(403, { error: 'Admins only' });
  if (!r2Configured()) return json(503, { error: 'Video storage is not set up on the server yet (R2 keys missing).' });

  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '').trim();
  if (!KNOWN.has(id)) return json(400, { error: 'Unknown exercise' });
  try {
    if (body.action === 'upload') {
      if (body.type !== 'video/mp4') return json(400, { error: 'Upload an .mp4 video' });
      if (!(Number(body.size) > 0 && Number(body.size) <= MAX_BYTES)) return json(400, { error: 'Video must be under 30 MB' });
      return json(200, { url: presignUpload(`${id}.mp4`) });
    }
    if (body.action === 'delete') { await deleteKey(`${id}.mp4`); return json(200, { ok: true }); }
    return json(400, { error: 'Unknown action' });
  } catch (err) {
    console.error('Videos:', err.message);
    return json(502, { error: 'Video storage did not answer. Try again.' });
  }
};
