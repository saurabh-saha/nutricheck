// One-click unsubscribe for the reminder email (F-501). The link carries the uid and an HMAC of "<purpose>:<uid>" made with the server
// secret REMINDER_SECRET, so it cannot be guessed or made for another person. Without the secret there is no link at all.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const PURPOSE = 'reminder-unsubscribe';
const UID = /^[A-Za-z0-9_-]{6,128}$/;
const SITE = () => process.env.URL || 'https://nutrichecks.netlify.app';

export const signToken = (uid, secret, purpose = PURPOSE) =>
  createHmac('sha256', secret).update(`${purpose}:${uid}`).digest('base64url');

export function verifyToken(uid, token, secret, purpose = PURPOSE) {
  if (!secret || typeof uid !== 'string' || typeof token !== 'string' || !UID.test(uid)) return false;
  const want = Buffer.from(signToken(uid, secret, purpose));
  const got = Buffer.from(token);
  return want.length === got.length && timingSafeEqual(want, got);
}

let warned = false;
/** The signed URL for this person, or null (and one log line) when REMINDER_SECRET is not set. */
export function unsubscribeUrl(uid, { secret = process.env.REMINDER_SECRET, base = SITE() } = {}) {
  if (!secret || !uid) {
    if (!warned) { warned = true; console.error('REMINDER_SECRET is not set: reminder emails go out without a one-click unsubscribe link.'); }
    return null;
  }
  return `${base}/.netlify/functions/unsubscribe?u=${encodeURIComponent(uid)}&t=${signToken(uid, secret)}`;
}
