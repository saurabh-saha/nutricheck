// Reads pasted lab-result text with the AI. The model call is injected so tests can use a scripted fake.
// Privacy: nothing here logs the text, the model's answer or any marker. Text only, never files.
import { sanitizeExtraction } from '../../src/utils/health/markers.js';
import { rulesBlock } from '../../src/utils/health/paste.js';
import { MAX_INPUT_CHARS, capStatus, overCapMessage } from '../../src/utils/health/limits.js';

// A model for structured extraction, not the small chat one. Override with HEALTH_GEMINI_MODEL.
export const healthModels = () => [process.env.HEALTH_GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest'];

export const modelPrompt = (text) => `You are reading text copied from a medical lab report. Turn its test results into JSON.\n\n${rulesBlock()}\n\nText:\n${text}`;

/** null when acceptable, else { status, code, error } (checked on the server again, whatever the browser did). */
export function checkText(text) {
  if (typeof text !== 'string' || !text.trim()) return { status: 400, code: 'bad_request', error: 'There is nothing to read.' };
  if (text.length > MAX_INPUT_CHARS) return { status: 413, code: 'too_long', error: overCapMessage(text), ...capStatus(text) };
  return null;
}

// Parse that tells "valid JSON with no results" apart from "not usable": the first is `empty`, the second is null.
const parse = (answer) => {
  let data = answer;
  if (typeof answer === 'string') { try { data = JSON.parse(answer); } catch { return null; } }
  const list = Array.isArray(data) ? data : data?.markers;
  if (!Array.isArray(list)) return null;
  const kept = sanitizeExtraction(data, { allowEmpty: true });
  return kept ? { ...kept, dropped: list.length - kept.markers.length } : null;
};

/** Returns { ok: true, result: { date, lab, markers, dropped } } or { ok: false, status, code, error }. */
export async function parseText(text, { generate, budgetMs = 22000 } = {}) {
  const bad = checkText(text);
  if (bad) return { ok: false, ...bad };
  const info = {};
  const result = await generate({ parts: [{ text: modelPrompt(text) }], parse, budgetMs, firstCapMs: 15000, geminiModels: healthModels(), info, label: 'health-parse' });
  if (!result) {
    const timedOut = (info.errors || []).length > 0 && info.errors.every((e) => /timed out/.test(e));
    return timedOut
      ? { ok: false, status: 504, code: 'timeout', error: 'The AI took too long.' }
      : { ok: false, status: 502, code: 'unreadable', error: "The AI couldn't make sense of that." };
  }
  if (!result.markers.length) return { ok: false, status: 422, code: 'empty', error: 'We found no test results in that text.' };
  return { ok: true, result };
}
