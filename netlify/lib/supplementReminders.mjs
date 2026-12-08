// Optional email for a supplement due today. OFF by default: nothing here runs unless SUPPLEMENT_EMAIL_REMINDERS is "on" on the server, and a
// supplement only counts when the person switched "Email me on due days" on for it. At most one email per person per day, never to someone who
// turned reminder emails off, a global cap per run, and the body has no names, doses or health values: only "a supplement is due today".
// The email client and the database are injected so tests can use fakes. Nothing here logs an address, a name or a supplement.
import { isDue, takenOn, cleanSupplement } from '../../src/utils/health/supplements.js';
import { zonedParts, bucketForHour, TIME_ZONE } from './reminders.mjs';

const APP_URL = process.env.URL || 'https://nutrichecks.netlify.app';

/** The server switch. Anything but the exact word "on" is off. */
export const supplementEmailsEnabled = (env = process.env) => String(env.SUPPLEMENT_EMAIL_REMINDERS || '').toLowerCase() === 'on';
/** How many supplement emails one run may send (a guard, not a target). */
export const dailyCap = (env = process.env) => Math.max(0, Math.floor(Number(env.SUPPLEMENT_EMAIL_DAILY_CAP) || 200));

/** The supplements to email about on a day: opted in, scheduled that day, not ticked. (isDue/takenOn read the day as a local date.) */
export function dueForEmail(rawList, day) {
  return (rawList || []).map((r) => cleanSupplement(r)).filter((s) => s && s.emailReminder && isDue(s, day) && !takenOn(s, day));
}

/** Subject and body: plain, no names, no doses, no values. */
export function buildSupplementEmail() {
  const subject = 'A supplement is due today';
  const html = `
<div style="background:#f1f5f9;padding:16px 8px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:20px;padding:20px;">
    <div style="font-size:16px;font-weight:bold;color:#0f172a;margin-bottom:12px;">NutriCheck</div>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#0f172a;">You have a supplement due today. Open NutriCheck to mark it taken.</p>
    <div style="text-align:center;"><a href="${APP_URL}/nutrition" style="display:inline-block;background:#2563eb;color:#ffffff;padding:12px 24px;border-radius:12px;text-decoration:none;font-weight:bold;font-size:15px;">Open NutriCheck</a></div>
    <p style="margin:24px 0 0;font-size:12px;color:#94a3b8;text-align:center;line-height:1.5;">
      Don't want these? <a href="${APP_URL}/settings" style="color:#64748b;">Turn off reminder emails in Settings</a>, or switch it off for a supplement in NutriCheck.<br/>
      NutriCheck only keeps a record. It is not medical advice.
    </p>
  </div>
</div>`;
  return { subject, html };
}

const supplementMark = (db, uid, day) => db.collection('users').doc(uid).collection('supplementReminderLog').doc(day);

/**
 * @param db   firebase-admin Firestore   @param send async (to, subject, html)   @param now Date   @param dryRun count only
 * Runs in the morning slot only. Returns counts, never names or addresses.
 */
export async function runSupplementReminders({ db, send, now = new Date(), dryRun = false, env = process.env }) {
  if (!supplementEmailsEnabled(env)) return { enabled: false };
  const { day, hour } = zonedParts(now, TIME_ZONE);
  if (bucketForHour(hour) !== 'morning') return { enabled: true, skipped: 'not the morning run' };
  const cap = dailyCap(env);
  const users = await db.collection('users').get();
  let eligible = 0, sent = 0, skipped = 0;
  for (const userDoc of users.docs) {
    if (sent >= cap) break;
    try {
      const user = userDoc.data() || {};
      const email = user.authInfo?.email;
      if (!email || user.reminders?.email === false) continue; // the same opt-out as every other reminder email
      const snap = await db.collection('users').doc(userDoc.id).collection('healthSupplements').get();
      const due = dueForEmail(snap.docs.map((d) => d.data()), day);
      if (!due.length) continue;
      eligible++;
      if (dryRun) continue;
      try { await supplementMark(db, userDoc.id, day).create({ sentAt: new Date().toISOString() }); }
      catch (err) { if (err?.code === 6 || /ALREADY_EXISTS|already exists/i.test(err?.message || '')) { skipped++; continue; } throw err; }
      try { const { subject, html } = buildSupplementEmail(); await send(email, subject, html); sent++; }
      catch (err) { await supplementMark(db, userDoc.id, day).delete().catch(() => {}); console.error('Supplement reminder failed'); void err; }
    } catch { console.error('Supplement reminder check failed'); }
  }
  return { enabled: true, day, eligible, sent, skipped, dryRun };
}
