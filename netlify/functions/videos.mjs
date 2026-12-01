// Exercise videos in the R2 bucket.
//   GET                          -> { base, ids: [exercise ids that have a video] }          (anyone; read from a cached index)
//   GET  ?whoami                 -> { admin: true|false }                                    (signed in)
//   POST { action: 'upload', id, type, size } -> { url } a 10-minute signed PUT URL        (admin)
//   POST { action: 'refresh' }   -> { ids } re-reads the bucket into the index              (admin)
//   POST { action: 'delete', id } -> { ids }                                                 (admin)
// Admins: ADMIN_EMAILS (comma-separated, verified Firebase email). Bucket keys: R2_* (see netlify/lib/r2.mjs).
import { checkOrigin, verifyFirebaseToken, blobStore } from '../lib/guard.mjs';
import { presignUpload, listKeys, deleteKey, r2Configured } from '../lib/r2.mjs';
import { EXERCISES } from '../../src/utils/exercises.js';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const BASE = process.env.VIDEO_PUBLIC_BASE || 'https://pub-f616be8e9b3147ea8fd7502e3845f43b.r2.dev';
const KNOWN = new Set(EXERCISES.map((e) => e.id));
const MAX_BYTES = 30 * 1024 * 1024; // 30 MB: a 10-20 s phone clip is far below
const TYPES = { 'video/mp4': 'mp4' };
const index = () => blobStore('exercise-videos');

const admins = () => (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
async function isAdmin(req) {
  const claims = await verifyFirebaseToken(req).catch(() => null);
  return Boolean(claims?.email && claims.email_verified !== false && admins().includes(String(claims.email).toLowerCase()));
}
async function rebuild() {
  const ids = (await listKeys()).map((k) => k.match(/^([a-z0-9-]+)\.mp4$/)?.[1]).filter((id) => id && KNOWN.has(id)).sort();
  await index().setJSON('index', { ids, at: Date.now() });
  return ids;
}

export default async (req) => {
  if (!checkOrigin(req)) return json(403, { error: 'Forbidden' });
  const url = new URL(req.url);

  if (req.method === 'GET') {
    if (url.searchParams.has('whoami')) return json(200, { admin: await isAdmin(req) });
    const saved = await index().get('index', { type: 'json' }).catch(() => null);
    return json(200, { base: BASE, ids: saved?.ids || [] });
  }
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
  if (!(await isAdmin(req))) return json(403, { error: 'Admins only' });
  if (!r2Configured()) return json(503, { error: 'Video storage is not set up yet (R2 keys missing on the server).' });

  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '').trim();
  try {
    if (body?.action === 'upload') {
      if (!KNOWN.has(id)) return json(400, { error: 'Unknown exercise' });
      if (!TYPES[body.type]) return json(400, { error: 'Upload an .mp4 video' });
      if (!(Number(body.size) > 0 && Number(body.size) <= MAX_BYTES)) return json(400, { error: 'Video must be under 30 MB' });
      return json(200, { url: presignUpload(`${id}.mp4`), key: `${id}.mp4` });
    }
    if (body?.action === 'refresh') return json(200, { ids: await rebuild() });
    if (body?.action === 'delete') {
      if (!KNOWN.has(id)) return json(400, { error: 'Unknown exercise' });
      await deleteKey(`${id}.mp4`);
      return json(200, { ids: await rebuild() });
    }
    return json(400, { error: 'Unknown action' });
  } catch (err) {
    console.error('Videos:', err.message);
    return json(502, { error: 'Video storage did not answer. Try again.' });
  }
};
