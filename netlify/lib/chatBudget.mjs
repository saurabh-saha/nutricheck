// Server-side storage for the chat's daily AI spend, one number per user (or per IP for guests) per UTC day.
// The browser never sees or sets it. Netlify Blobs, like the other daily counters (guard.mjs).
import { getBlobStore, today } from './guard.mjs';
import { budgetStatus, dailyBudgetUsd, estimateCost } from '../../src/chat/budget.js';

const key = ({ uid, ip }) => `${today()}/${uid ? `user/${uid}` : `ip/${ip || 'unknown'}`}`;
const store = () => getBlobStore('chat-budget');

/** Where this user stands today (reads the stored spend). */
export async function chatBudget(who, env = process.env) {
  const spent = (await store().get(key(who), { type: 'json' }).catch(() => null)) || 0;
  return budgetStatus(spent, dailyBudgetUsd(env));
}

/** Adds the estimated cost of one model call (from the provider's token usage) and returns the new status. */
export async function addChatSpend(who, call, env = process.env) {
  const s = store();
  const spent = ((await s.get(key(who), { type: 'json' }).catch(() => null)) || 0) + estimateCost(call);
  await s.setJSON(key(who), spent);
  return budgetStatus(spent, dailyBudgetUsd(env));
}
