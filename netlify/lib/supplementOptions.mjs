// Product ideas for one nutrient in one country. The model call is injected so tests can use a scripted fake.
// Privacy: the request carries ONLY { nutrient, country, form }. No lab values, names, dates or account details ever reach the model.
// Nothing here stores or logs the request or the answer.
import { NUTRIENTS } from '../../src/utils/health/supplements.js';

export const FORMS = ['any', 'softgel', 'capsule', 'tablet', 'sachet', 'drops'];
export const NUTRIENT_KEYS = Object.keys(NUTRIENTS);
export const MAX_OPTIONS = 3;

/** null when acceptable, else { status, code, error }. Checked on the server whatever the browser sent. */
export function checkRequest(body) {
  const keys = Object.keys(body || {}).sort().join(',');
  if (keys !== 'country,form,nutrient') return { status: 400, code: 'bad_request', error: 'Bad request.' };
  if (!NUTRIENT_KEYS.includes(body.nutrient)) return { status: 400, code: 'bad_request', error: 'Bad request.' };
  if (typeof body.country !== 'string' || !/^[A-Z]{2}$/.test(body.country)) return { status: 400, code: 'bad_request', error: 'Bad request.' };
  if (!FORMS.includes(body.form)) return { status: 400, code: 'bad_request', error: 'Bad request.' };
  return null;
}

export const modelPrompt = ({ nutrient, country, form }) => `List up to ${MAX_OPTIONS} widely sold supplement products (a brand and product name, or a plain product type) containing ${NUTRIENTS[nutrient].label}, sold in the country with ISO code ${country}.${form === 'any' ? '' : ` Prefer the ${form} form.`}
Return JSON only: {"options":[{"name":"...","form":"softgel|capsule|tablet|sachet|drops","label":"one short tip on what to read on the label"}]}
Rules: no dose, no strength, no amounts or numbers with units, no price, no "best" or "top", no health claims (never cure, treat, prevent or boost), no instructions on how much to take. If you are not sure a product is sold there, give a plain product type instead of a brand.`;

// Anything that looks like a dose, a claim, a ranking or a price is dropped.
const DOSE = /(?<![A-Za-z])\d[\d.,]*\s*(mg|mcg|µg|ug|g|iu|ml|%|tablets?|capsules?|softgels?|drops|times|x)\b|\bper day\b|\bdaily\b|\ba day\b/i;
const CLAIM = /\b(cure[sd]?|treat(s|ed|ment)?|heal(s|ed)?|prevent(s|ed)?|boost(s|ed)?|diagnos\w*|detox\w*|should take|you should|must take|take\s+\d|best|top[- ]rated|number one|#1|cheap(est)?|price|\$|₹|£|€|rs\.?\s*\d|guarantee\w*|clinically|proven)\b|[$₹£€]/i;
const clean = (s, max) => (typeof s === 'string' ? s.replace(/[<>`{}\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const bad = (s) => !s || DOSE.test(s) || CLAIM.test(s) || /https?:|www\./i.test(s);

/** Model answer (string or object) -> [{ name, form, label }] with only safe entries, or null when nothing usable. */
export function sanitize(answer, { form: wanted = 'any' } = {}) {
  let data = answer;
  if (typeof answer === 'string') { try { data = JSON.parse(answer); } catch { return null; } }
  const list = Array.isArray(data) ? data : data?.options;
  if (!Array.isArray(list)) return null;
  const out = [], seen = new Set();
  for (const o of list) {
    if (!o || typeof o !== 'object') continue;
    const name = clean(o.name, 60);
    const form = FORMS.includes(o.form) && o.form !== 'any' ? o.form : '';
    const label = clean(o.label, 100);
    if (bad(name) || bad(label) || !form) continue;
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, form, label });
    if (out.length === MAX_OPTIONS) break;
  }
  void wanted;
  return out.length ? out : null;
}

/** { ok: true, options } or { ok: false, status, code, error }. On any failure the page shows only its own generic label tips. */
export async function suggest(body, { generate, budgetMs = 15000, models = ['gemini-flash-lite-latest'] } = {}) {
  const badReq = checkRequest(body);
  if (badReq) return { ok: false, ...badReq };
  const req = { nutrient: body.nutrient, country: body.country, form: body.form }; // exactly these three fields, nothing else
  const options = await generate({ parts: [{ text: modelPrompt(req) }], parse: (a) => sanitize(a, req), budgetMs, firstCapMs: 10000, geminiModels: models, info: {}, label: 'supplement-options' });
  if (!options) return { ok: false, status: 502, code: 'unavailable', error: 'No suggestions right now.' };
  return { ok: true, options };
}
