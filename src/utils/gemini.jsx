// Gemini is called through the Netlify Function in netlify/functions/gemini.mjs.
// The API key stays on the server; nothing secret is bundled into the browser.
export { extractJsonFromText } from './extractJson.js';
import { auth } from './firebaseConfig';

const GEMINI_ENDPOINT = '/.netlify/functions/gemini';
const CLIENT_TIMEOUT_MS = 12000;
const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [1000, 2500]; // before attempt 2 and 3 (plus jitter)
const MAX_IMAGE_SIDE = 1024;

// Downscale and re-encode the photo so the upload stays small (function body limit is 6 MB).
const imageToBase64Jpeg = async (file) => {
  const bitmap = await createImageBitmap(file).catch(() => {
    const err = new Error("We couldn't read that photo. Try a JPEG or PNG.");
    err.status = 400;
    throw err;
  });
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return { data: dataUrl.split(',')[1], mimeType: 'image/jpeg' };
};

const callGemini = async (payload, timeoutMs = CLIENT_TIMEOUT_MS) => {
  // Logged-in users get a higher daily limit; the server verifies this token.
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const res = await fetch(GEMINI_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Gemini function failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data.result;
};

// Worth retrying: the AI was busy/slow or the network blipped. Not: bad input or limits.
const isTransient = (err) =>
  err.name === 'TimeoutError' || err.name === 'TypeError' || !err.status || err.status >= 500;

// No connection: the browser says so, or fetch itself failed (a TypeError, not an HTTP status).
export const isOffline = (err) => (typeof navigator !== 'undefined' && navigator.onLine === false) || (err?.name === 'TypeError' && !err.status);
export const OFFLINE_MESSAGE = "You look offline. Your entries are saved on this phone; try again when you're back online.";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Retry transient failures with exponential backoff (+ jitter).
// onAttempt(n, max) is called before each try so the UI can say "try 2 of 3".
async function withRetries(fn, onAttempt) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    onAttempt?.(attempt, MAX_ATTEMPTS);
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransient(err) || attempt === MAX_ATTEMPTS) break;
      await sleep(BACKOFF_MS[attempt - 1] + Math.random() * 400);
    }
  }
  throw lastErr;
}

export const getNutritionFromGemini = async (dish, quantity = 1, unit = 'bowl') => {
  try {
    return await callGemini({ kind: 'nutrition', dish, quantity, unit });
  } catch (err) {
    console.error('Gemini error:', err);
    return null;
  }
};

// Throws an Error with a user-facing message and `transient` (true = AI busy / network).
// `photos`: up to 3 File objects of the same meal (or a single File, or null).
export const getDishSuggestionsFromGemini = async (dish, quantity, unit, photos, { onAttempt } = {}) => {
  const files = (Array.isArray(photos) ? photos : photos ? [photos] : []).slice(0, 3);
  const images = await Promise.all(files.map(imageToBase64Jpeg));
  try {
    const result = await withRetries(() => callGemini({ kind: 'suggestions', dish, quantity, unit, images }), onAttempt);
    return Array.isArray(result) ? result : [];
  } catch (err) {
    console.error('Gemini error:', err);
    const transient = isTransient(err);
    const out = new Error(isOffline(err) ? OFFLINE_MESSAGE : transient ? 'The AI is busy right now. Please try again in a moment.' : err.message);
    out.transient = transient;
    out.status = err.status;
    throw out;
  }
};

// One entry per food in a search that named several ("2 rotis, dal and rice").
// `foods` is the app's own split of `text`; the AI confirms or corrects it.
// Throws like getDishSuggestionsFromGemini (user-facing message + `transient`).
export const getMealBreakdownFromGemini = async (text, foods, { onAttempt } = {}) => {
  try {
    const result = await withRetries(() => callGemini({ kind: 'items', text, foods }), onAttempt);
    return Array.isArray(result) ? result : [];
  } catch (err) {
    console.error('Gemini error:', err);
    const transient = isTransient(err);
    const out = new Error(isOffline(err) ? OFFLINE_MESSAGE : transient ? 'The AI is busy right now. Please try again in a moment.' : err.message);
    out.transient = transient;
    out.status = err.status;
    throw out;
  }
};

// Is a typed exercise one we have, or a new one? -> { match: id } | { match: null, exercise }
// `known`: [{ id, name }] the AI may match to. Throws like the other searches.
export const matchExerciseWithAI = async (text, known, { onAttempt } = {}) => {
  try {
    return await withRetries(() => callGemini({ kind: 'exercise', text, known }), onAttempt);
  } catch (err) {
    console.error('Gemini error:', err);
    const transient = isTransient(err);
    const out = new Error(isOffline(err) ? OFFLINE_MESSAGE : transient ? 'The AI is busy right now. Please try again in a moment.' : err.message);
    out.transient = transient;
    throw out;
  }
};

// One week of a gym plan from the person's goal, weights and current plan (the AI fills the profile's inputs).
// payload: { motive, level, focus, perWeek, weekNo, parts: { chest: { days, kg }, ... }, current: [{ name, exercises: [{ id, sets: [[reps, kg]] }] }] }
// -> { note, perWeek, parts: { part: { days } }, sessions: [{ name, exercises: [{ id, sets: [{ reps, kg }] }] }] }
export const suggestPlanWithAI = async (payload, { onAttempt } = {}) => {
  try {
    return await withRetries(() => callGemini({ kind: 'plan', ...payload }, 20000), onAttempt);
  } catch (err) {
    console.error('Gemini error:', err);
    const transient = isTransient(err);
    const out = new Error(isOffline(err) ? OFFLINE_MESSAGE : transient ? 'The AI took too long. Please try again in a moment.' : err.message);
    out.transient = transient;
    out.status = err.status;
    throw out;
  }
};

// 3 ideas for the coming meal, from the day so far. Returns [] if the AI is unavailable.
// payload: { meal, eaten, targets, usual: [names], today: [names] }
export const getMealIdeas = async (payload) => {
  try {
    const result = await callGemini({ kind: 'ideas', ...payload });
    return Array.isArray(result) ? result : [];
  } catch (err) {
    console.warn('Meal ideas unavailable:', err.message);
    return [];
  }
};

// 2-3 easy fixes for nutrients someone keeps missing. Returns [] if unavailable.
// payload: { misses: [{ key, kind, avg, target }], usual: [names] }
export const getMissFixes = async (payload) => {
  try {
    const result = await callGemini({ kind: 'fixes', ...payload });
    return Array.isArray(result) ? result : [];
  } catch (err) {
    console.warn('Fixes unavailable:', err.message);
    return [];
  }
};

// "Estimate now": sugar, saturated fat, omega-3 and vitamin D for foods that are already logged, in one call.
// Returns one object per dish (same order), each with only the nutrients the AI could estimate. Throws like the other lookups.
export const estimateExtrasFromGemini = async (dishes, { onAttempt } = {}) => {
  try {
    const result = await withRetries(() => callGemini({ kind: 'estimate', dishes }), onAttempt);
    return Array.isArray(result) ? result : [];
  } catch (err) {
    const transient = isTransient(err);
    const out = new Error(isOffline(err) ? OFFLINE_MESSAGE : transient ? 'The AI is busy right now. Please try again in a moment.' : err.message);
    out.transient = transient;
    out.status = err.status;
    throw out;
  }
};

// "Ask about your data": `context` is buildAskContext(...) (src/utils/askData.js). Returns the answer text; throws like the other lookups.
export const askAboutMyData = async (question, context, { onAttempt, history = [] } = {}) => {
  try {
    const r = await withRetries(() => callGemini({ kind: 'ask', question, context, history }, 22000), onAttempt);
    return typeof r === 'string' ? { answer: r, log: null } : r; // { answer, log }
  } catch (err) {
    console.error('Gemini error:', err);
    const transient = isTransient(err);
    const out = new Error(isOffline(err) ? OFFLINE_MESSAGE : transient ? 'The AI is busy right now. Please try again in a moment.' : err.message);
    out.transient = transient;
    out.status = err.status;
    throw out;
  }
};
