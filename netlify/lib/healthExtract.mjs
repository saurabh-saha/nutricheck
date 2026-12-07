// Reads the markers out of a lab report with the AI. The model call is injected so tests can use a scripted fake.
// Privacy: nothing here logs the file, the prompt answer or any marker; patient details are told to be ignored and never kept.
import { sanitizeExtraction } from '../../src/utils/health/markers.js';

export const MAX_FILE_BASE64 = 4_500_000; // ~3.3 MB of file; the function body limit is 6 MB
export const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export const PROMPT = `You are reading a medical lab report (a PDF or photo) so its numbers can be listed.
Return strictly JSON: {"reportDate": "YYYY-MM-DD" or null, "lab": string or null, "markers": [ ... ]}.
- reportDate: the date the sample was collected (not the print date). null if unclear.
- lab: the name of the lab company only, or null.
- markers: one object per test result that has a NUMBER: {"name": string, "value": number, "unit": string, "low": number or null, "high": number or null, "flag": "low" | "normal" | "high" | null}.
  - name: the test name as printed ("Haemoglobin", "LDL Cholesterol"), without the method line.
  - low / high: the printed reference range limits. "<5.7" gives low null and high 5.7. ">13" gives low 13 and high null. null when there is no range.
  - flag: the lab's own H/L marker if one is printed, else null.
  - Skip text-only results (urine colour, "Absent", "Nil"), interpretation tables, notes and comments.
- NEVER include the patient's name, age, sex, ID, phone, address, doctor or barcode anywhere in the output.
- Copy numbers exactly as printed. Do not guess, convert units or fill in missing values.
JSON only, no extra text.`;

/** null when the file is acceptable, else { status, error }. Checked before any daily limit is spent. */
export function checkFile(file) {
  if (!file || typeof file.data !== 'string' || !file.data) return { status: 400, error: 'No file was sent.' };
  if (!ALLOWED_TYPES.includes(file.mimeType)) return { status: 415, error: 'Please upload a PDF or a JPEG, PNG or WebP photo.' };
  if (file.data.length > MAX_FILE_BASE64) return { status: 413, error: 'That file is too large. Please use one under 3 MB (or a photo of the key pages).' };
  return null;
}

/**
 * file: { data: base64, mimeType }. generate: (opts) => parsed value or null (the shape of netlify/lib/ai.mjs#generate).
 * Returns { ok: true, report } or { ok: false, status, error }.
 */
export async function extractReport(file, { generate, budgetMs = 22000 } = {}) {
  const bad = checkFile(file);
  if (bad) return { ok: false, ...bad };
  const report = await generate({
    parts: [{ text: PROMPT }, { inlineData: { data: file.data, mimeType: file.mimeType } }],
    parse: (text) => sanitizeExtraction(text),
    budgetMs,
    label: 'health-extract',
  });
  if (!report) return { ok: false, status: 502, error: "Couldn't read any results from that file. Try a clearer photo or a different page, or add them by hand." };
  return { ok: true, report };
}
