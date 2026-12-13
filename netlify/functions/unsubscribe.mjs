// Turns one person's email reminders off from the link in the email. No login: the signed link is the proof (see lib/unsubscribe.mjs).
// GET (the link) and POST (the mail app's one-click button, RFC 8058) do the same thing.
import { getDb } from '../lib/services.mjs';
import { verifyToken } from '../lib/unsubscribe.mjs';

const page = (status, title, body) => new Response(
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:0 auto;padding:3rem 1rem;line-height:1.5;color:#0f172a">
<h1 style="font-size:1.4rem">${title}</h1><p>${body}</p><p><a href="/settings" style="color:#2563eb">Open Settings</a></p></body></html>`,
  { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

// `db` is a Firestore or a function that returns one. A function is only called after the link has been verified, so a
// tampered link never touches the service account, and a missing service account on a valid link gets the friendly 500 page.
export async function handle(req, { db, secret = process.env.REMINDER_SECRET } = {}) {
  if (req.method !== 'GET' && req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const url = new URL(req.url);
  const uid = url.searchParams.get('u') || '';
  const token = url.searchParams.get('t') || '';
  if (!verifyToken(uid, token, secret)) return page(400, 'This link is not valid', 'It may be incomplete or out of date. You can turn reminders off in Settings.');
  try {
    const firestore = typeof db === 'function' ? db() : db;
    await firestore.collection('users').doc(uid).set({ reminders: { email: false } }, { merge: true });
  } catch (err) {
    console.error('Unsubscribe failed:', err.message);
    return page(500, 'Something went wrong', 'We could not change your setting. Please try again, or turn reminders off in Settings.');
  }
  return page(200, 'You are unsubscribed', 'You will not get reminder emails any more. You can turn reminders back on in Settings.');
}

export default (req) => handle(req, { db: getDb });
