// Server-side Firebase Admin + Gmail sender, configured from Netlify env vars:
//   FIREBASE_SERVICE_ACCOUNT  service account JSON (or base64 of it)
//   GMAIL_USER, GMAIL_PASS    Gmail address + app password
//   REMINDER_SECRET           secret for the signed unsubscribe link in reminder emails (no secret = no link)
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import nodemailer from 'nodemailer';

export const getDb = () => {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
    const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    initializeApp({ credential: cert(JSON.parse(json)) });
  }
  return getFirestore();
};

// The message as nodemailer gets it: a plain-text part and, when there is a signed link, the one-click unsubscribe headers (RFC 8058).
export const mailOptions = ({ from, to, subject, html, text, unsubscribeUrl }) => ({
  from, to, subject, html,
  ...(text ? { text } : {}),
  ...(unsubscribeUrl ? { headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}),
});

let transporter = null;
export const makeSender = () => {
  const { GMAIL_USER, GMAIL_PASS } = process.env;
  if (!GMAIL_USER || !GMAIL_PASS) throw new Error('GMAIL_USER / GMAIL_PASS are not set');
  transporter ||= nodemailer.createTransport({
    service: 'gmail',
    auth: { user: GMAIL_USER, pass: GMAIL_PASS.replace(/\s+/g, '') },
  });
  return (to, subject, html, { text, unsubscribeUrl } = {}) => transporter.sendMail(mailOptions({ from: `"🥗 NutriCheck" <${GMAIL_USER}>`, to, subject, html, text, unsubscribeUrl }));
};

export const isAdminEmail = (email) =>
  Boolean(email) && email.toLowerCase() === (process.env.GMAIL_USER || '').toLowerCase();
