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
  if (!kept) return null;
  // Results the model listed instead of giving a number ("Absent", "<0.5"): counted and shown, never silent.
  const skipped = (Array.isArray(data?.skipped) ? data.skipped : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 60)).slice(0, 20);
  return { ...kept, skipped, dropped: list.length - kept.markers.length + skipped.length };
};

const esc = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** True when the text only ever shows this value with a < or > in front ("<0.5"): the model turned a limit into a measured value. */
export function isCensoredInText(text, value) {
  const v = esc(String(value));
  const plain = new RegExp(`(?<![<>≤≥\\d.]\\s*)(?<![\\d.])${v}(?![\\d])`);
  const cens = new RegExp(`[<>≤≥]\\s*${v}(?![\\d])`);
  return cens.test(text) && !plain.test(text);
}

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
  // A value that is only printed as "<x" / ">x" in the text is not a measurement: move it to the skipped list.
  const censored = result.markers.filter((m) => isCensoredInText(text, m.value));
  if (censored.length) {
    result.markers = result.markers.filter((m) => !censored.includes(m));
    result.skipped = [...(result.skipped || []), ...censored.map((m) => `${m.name}: limit printed with < or >`)].slice(0, 20);
    result.dropped = (result.dropped || 0) + censored.length;
  }
  if (!result.markers.length) return { ok: false, status: 422, code: 'empty', error: 'We found no test results in that text.' };
  return { ok: true, result };
}
