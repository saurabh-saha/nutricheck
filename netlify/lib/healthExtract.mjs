// Reads lab results out of one piece of a report (some pages of text, or one page image) with the AI.
// The model call is injected so tests can use a scripted fake.
// Privacy: nothing here logs the text, the image, the model's answer or any marker. The browser already removed patient detail lines
// from the text, and the prompt says to ignore any that remain.
import { sanitizeExtraction } from '../../src/utils/health/markers.js';

export const MAX_TEXT_CHARS = 12_000;
export const MAX_IMAGE_BASE64 = 1_800_000;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// A model suited to long structured extraction; override with HEALTH_GEMINI_MODEL. Not the small chat model.
export const healthModels = () => [process.env.HEALTH_GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest'];

const RULES = `Return strictly JSON: {"reportDate": "YYYY-MM-DD" or null, "lab": string or null, "markers": [ ... ]}.
- reportDate: the date the sample was collected (not the print date). null if this part does not show it.
- lab: the name of the lab company only, or null.
- markers: one object per test result that has a NUMBER: {"name": string, "value": number, "unit": string, "low": number or null, "high": number or null, "flag": "low" | "normal" | "high" | null, "page": number or null}.
  - name: the test name as printed ("Haemoglobin", "LDL Cholesterol"), without the method line.
  - low / high: the printed reference range limits. "<5.7" gives low null and high 5.7. ">13" gives low 13 and high null. null when there is no range.
  - flag: the lab's own H/L marker if one is printed, else null.
  - page: the page number from the "=== Page N ===" line above the result (or null).
  - Skip text-only results (urine colour, "Absent", "Nil"), interpretation tables, notes and comments.
- If this part has no test results, return an empty markers list.
- NEVER include the patient's name, age, sex, ID, phone, address, doctor or barcode anywhere in the output.
- Copy numbers exactly as printed. Do not guess, convert units or fill in missing values.
JSON only, no extra text.`;

export const TEXT_PROMPT = (text) => `You are reading part of a medical lab report. The text below was taken from its pages.\n${RULES}\n\n${text}`;
export const IMAGE_PROMPT = `You are reading one page of a medical lab report (a photo or scan).\n${RULES}`;

/** null when the chunk is acceptable, else { status, code, error }. */
export function checkChunk(chunk) {
  if (chunk && typeof chunk.text === 'string') {
    if (!chunk.text.trim()) return { status: 400, code: 'bad_file', error: 'That part of the report was empty.' };
    if (chunk.text.length > MAX_TEXT_CHARS) return { status: 413, code: 'too_large', error: 'That part of the report was too long to read at once.' };
    return null;
  }
  if (chunk && chunk.image && typeof chunk.image.data === 'string' && chunk.image.data) {
    if (!IMAGE_TYPES.includes(chunk.image.mimeType)) return { status: 415, code: 'bad_file', error: 'Please use a JPEG, PNG or WebP photo.' };
    if (chunk.image.data.length > MAX_IMAGE_BASE64) return { status: 413, code: 'too_large', error: 'That page image was too large.' };
    return null;
  }
  return { status: 400, code: 'bad_file', error: 'No report content was sent.' };
}

/**
 * chunk: { text } or { image: { data, mimeType } }. generate has the shape of netlify/lib/ai.mjs#generate.
 * Returns { ok: true, result: { date, lab, markers } } (markers may be empty) or { ok: false, status, code, error }.
 */
export async function extractChunk(chunk, { generate, budgetMs = 20000 } = {}) {
  const bad = checkChunk(chunk);
  if (bad) return { ok: false, ...bad };
  const parts = chunk.text !== undefined
    ? [{ text: TEXT_PROMPT(chunk.text) }]
    : [{ text: IMAGE_PROMPT }, { inlineData: { data: chunk.image.data, mimeType: chunk.image.mimeType } }];
  const info = {};
  const result = await generate({
    parts,
    parse: (text) => sanitizeExtraction(text, { allowEmpty: true }),
    budgetMs,
    firstCapMs: 14000, // the chat cap (6 s) is far too short for a page of results
    geminiModels: healthModels(),
    info,
    label: 'health-extract',
  });
  if (result) return { ok: true, result };
  const timedOut = (info.errors || []).length > 0 && info.errors.every((e) => /timed out/.test(e));
  return timedOut
    ? { ok: false, status: 504, code: 'timeout', error: 'The AI took too long on this part.' }
    : { ok: false, status: 502, code: 'unreadable', error: "The AI couldn't read this part." };
}
